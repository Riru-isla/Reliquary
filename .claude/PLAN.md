# Reliquary: Hobby Inventory & Paint Project Manager (Implementation Plan)

**Reliquary** is a personal-use app for tracking a miniature (Warhammer 40K first) collection: what boxes I own, which miniatures they contain, their painting status, paint recipes, a paint shopping list, and an AI assistant that does data entry and answers questions about my collection.

This document is the spec for the implementation. Build it phase by phase (see "Phases"). Do not skip ahead. Each phase must be usable and tested before the next starts.

> **Modules (2026-11-07):** the phases are now split into module docs in [`modules/`](modules/README.md). This file stays the master spec for principles, stack and cross-cutting rules. Each module doc holds the detailed scope, screens and open questions for its part of the app. See section 9 for how phases map to modules.

---

## 1. Goals and non-goals

**Goals**
- Track products (boxes), the models they contain, and the owned copies with a painting status.
- Reusable paint recipes attached to a photo of a miniature, with numbered pins on regions.
- Paint inventory and shopping list (owned / wishlist / bought), to avoid buying duplicate paints. Replaces an earlier iOS app that was abandoned.
- Conversational AI that (a) adds boxes to the inventory, (b) searches the collection in natural language, (c) answers painting questions.
- Installable PWA usable on a phone. (Offline use in a store with poor signal is postponed, see [99-later](modules/99-later.md).)

**Non-goals (for now)**
- 3D viewer / VR room.
- Web-scraping agent that gathers data automatically.
- Rules, points, or game-balance data.
- Multi-tenant public product. The app is single-user, but data is account-scoped from day one so a second user can be added later.
- Deployment decisions (see "Open decisions").

---

## 2. Principles

1. **The AI proposes, plain code writes.** LLM output is never written to the database directly. The model parses text and calls tools. Tools validate input, and anything that creates or changes data goes through a confirmation step shown to the user.
2. **Counts and lookups are SQL, not model judgment.** "How many models are pending?" is a tool call that runs a query. The model only words the answer.
3. **Capture fast, enrich later.** Creating a record needs minimal data. Completeness is computed, not stored.
4. **Generic core, domain modules.** The core has no hard-coded 40K values. Factions and games are user-managed tables, never enums or fixed lists in code. Domain-specific fields live in a JSONB `properties` column (not `attributes`, which Active Record reserves), and painting features live in their own namespaced module.
5. **Account scoping everywhere.** Every table has `account_id`. Every query goes through the current account. This includes the assistant (module 04): its tools take the account from the signed-in session on the server, never from the model, so a question like "how many Intercessors have I built?" can only ever see that account's data. Anything across accounts ("what most users do") is out until there are real users, and then only with explicit consent (GDPR).
6. **Safe by default.** No destructive operation runs by default. Deletes are soft (`discarded_at`) unless stated otherwise. Migrations must be reversible. Seed and fixture data is synthetic.
7. **Painting journal first.** Reliquary is, at heart, a painting journal for its owner: fast and easy enough that keeping it never feels like a chore. Features are judged by that. Other collectors and other collection types are not designed for now (see [99-later](modules/99-later.md)); they come after a production-ready app exists and real users give feedback.
8. **Separable modules** (agreed 2026-11-15), so that modules could one day be switched on or off per account. **A guideline, not a strict rule:** when a new idea turns out to be an extension of an existing module rather than a module of its own, extend that module. Recommendations should weigh this case by case, not apply the line mechanically.
   - Each module keeps its own tables (namespaced, like `Painting::`), and dependencies point one way, towards the core: Workbench and Paint Vault use the Collection; the Collection never knows about painting.
   - No module-specific columns on core tables: painting data lives in painting tables that point to models and boxes.
   - Shared features (photos, notes, tags, the attention bell; later locations or prices) stay generic, attachable to any record, with validations in Rails.

---

## 3. Repository layout

```
reliquary/
  backend/          Rails 8 API-only app
  frontend/         Vue 3 + Vite + TypeScript PWA
  bin/dev           starts Rails, Vite and the job worker together
  README.md         commands for both sides
  CLAUDE.md         entry point for coding agents
  .claude/
    PLAN.md         this file
    modules/        one spec per module (see modules/README.md)
```

Each side has its own tests and can be run independently.

The repository is **private**, under a personal GitHub account. Do not publish it, add public CI integrations that expose its contents, or push anything outside this repo without asking.

**Naming**
- App name: **Reliquary**. Use it for the Rails application module (`Reliquary`), the database names (`reliquary_development`, `reliquary_test`), the `package.json` name, and the README title.
- The painting module keeps the name **Paint Vault** in the UI (the namespaced code stays `Painting::`), as a nod to the earlier iOS app.

---

## 4. Tech stack

**Backend** (`backend/`)
- Rails 8, API mode, Ruby (latest stable)
- PostgreSQL 18 with `pgvector` (`neighbor` gem) and JSONB. In development it runs on port 5433, next to an older Postgres used by other projects (see 00-foundation)
- Solid Queue for background jobs (no Redis)
- Rails 8 authentication generator (cookie session)
- Active Storage + libvips for photos (local disk now; keep config swappable to S3-compatible)
- `llm_kit`, our own gem for LLM access (private repo `Riru-isla/llm_kit`, extracted from Buckets): local models first (Ollama), any OpenAI-compatible provider, Claude optional; fallback order and providers from `config/llm.yml`
- RSpec, FactoryBot, WebMock, SimpleCov (100% line coverage, enforced)

**Frontend** (`frontend/`)
- Vue 3 (Composition API, `<script setup>`), Vite, TypeScript
- Pinia, Vue Router
- `vite-plugin-pwa` (manifest + service worker for the app shell; offline data is postponed, see module 99)
- Vitest + Vue Test Utils; Playwright for 2-3 end-to-end flows

**Integration**
- Same-origin in production: frontend served as static files, `/api` proxied to Rails. This avoids CORS and keeps the cookie session simple. In development, Vite proxies `/api` to Rails.
- Streaming AI responses via Server-Sent Events.

---

## 5. Domain model

All tables include `account_id`, `created_at`, `updated_at`. "Discardable" means a nullable `discarded_at` column (soft delete).

> **Updated 2026-11-07, see [01-collection.md](modules/01-collection.md):** `games`, `factions` and `subfactions` are tables now (Game → Faction → optional Subfaction; one game per model). Tags are shared across the whole app. **Owned items have no painting status:** status, split and status history move to Workbench projects ([03-workbench.md](modules/03-workbench.md)). The module docs win where this section differs.

### Core (generic)

| Table | Purpose | Key columns |
|---|---|---|
| `accounts` | Tenant | `name` |
| `users` | Login | `account_id`, `email`, auth fields |
| `catalog_items` | What exists, unit level (a "model" in the miniature sense, e.g. "Logan Grimnar") | `name`, `kind`, `properties` (jsonb), `status` (`stub`/`reviewed`), `created_via` (`wizard`/`manual`/`import`), `reviewed_at`, `embedding` (vector) |
| `products` | A sellable box | `name`, `sku` (nullable), `source_url` (nullable), `properties` (jsonb), `last_verified_at` |
| `product_contents` | Box contents | `product_id`, `catalog_item_id`, `quantity` |
| `owned_items` | What I own (one row per acquisition) | `catalog_item_id`, `product_id` (nullable, origin), `quantity`, `acquired_at`, `notes` |
| `photos` + `photo_links` | Images as a standalone entity (Active Storage attachment), linkable to many records. See [01-collection.md](modules/01-collection.md), "Photos" | `photos`: `caption`, `taken_at`, `stage`; `photo_links`: `photo_id`, polymorphic `subject` |
| `tags`, `taggings` | Free tags | `name` |
| `suggestion_logs` | AI suggestion audit | `subject` (polymorphic), `field`, `suggested_value`, `final_value`, `outcome` (`accepted`/`edited`/`rejected`), `model_name`, `prompt_version` |

**Rules**
- `product_contents.quantity` is a plain per-product fact. Never derive one box's contents from another's (a box of 15 is not "3 boxes of 5").
- Buying a product creates `owned_items` from that product's contents as a snapshot. Later changes to the product do not alter existing owned items.
- `owned_items` record quantities only, with no painting status. Painting status belongs to Workbench projects (module 03).
- A `catalog_item` is **complete** when it has a name, a photo, a game and a faction. Completeness is a Ruby method (`#missing_fields`), not a column. The stub queue is `status = 'stub'`, and a record automatically becomes `reviewed` when `missing_fields` is empty after an update.

### Painting module (namespaced `Painting::`)

| Table | Purpose | Key columns |
|---|---|---|
| `paints` | Paint catalog | `brand`, `name`, `range`, `hex` (nullable), `properties` |
| `paint_stock` | My paints and shopping list (see [02-paint-vault.md](modules/02-paint-vault.md); `bought` dropped, brands/ranges/types are tables) | `paint_id`, `state` (`owned` / `wishlist`), `quantity`, `notes` |
| `recipes` | Reusable set of paints | `name`, `notes` |
| `recipe_steps` | Ordered steps in a recipe (superseded, see [03-workbench.md](modules/03-workbench.md)) | `recipe_id`, `position`, `description` (free text); paints and mixes in `recipe_step_paints` |
| `schemes` | A painting scheme for a catalog item or owned item | `catalog_item_id`, `name`, `photo_id` |
| `scheme_regions` | A numbered pin on the photo | `paint_scheme_id`, `label` (e.g. "saddle"), `x`, `y` (normalized 0-1), `recipe_id` (nullable), `notes` |

**Features this module must support**
- Shopping list: add a paint as `wishlist`, mark it `bought`. Adding a paint already `owned` shows a duplicate warning.
- "Missing paints" for a scheme: paints in the scheme's recipes that are not `owned`, with a one-click action to add them to the shopping list.

---

## 6. API (JSON, under `/api/v1`)

Standard REST resources for: `catalog_items`, `products`, `product_contents`, `owned_items` (plus `POST /owned_items/:id/split`), `photos`, `tags`, `paints`, `paint_stock`, `recipes`, `schemes`, `scheme_regions`.

Additional endpoints:
- `GET /catalog_items/pending`: stubs, each with `missing_fields`.
- `GET /stats/pending_counts`: counts of stubs by kind.
- `POST /ai/chat`: SSE stream. Body: conversation id + message. Emits text deltas, tool-call events, and `confirmation_request` events.
- `POST /ai/confirmations/:id`: approve or reject a pending proposal. Only an approval executes the write.
- `POST /ai/suggestions` (for a catalog item): returns proposed field values.

Conventions: pagination on lists, consistent error shape (`{ error: { code, message, details } }`), all responses account-scoped, request specs for every endpoint.

---

## 7. AI design

### 7.1 Architecture
- An `Ai::Assistant` service uses `llm_kit` (`LlmKit::Client` + `LlmKit::ToolLoop`), holds the system prompt, and registers **tools**. The model name and provider come from config, never hard-coded.
- Each tool is a plain Ruby class with a JSON schema for input, validation, and an `execute` method. Read-only tools run immediately. **Write tools never write on call.** They create a `Proposal` record (`ai_proposals`: `kind`, `payload` jsonb, `status`: pending/approved/rejected) and return it. The UI shows it as a confirmation card. Approval executes the write through normal model code.
- Conversations and messages are stored (`ai_conversations`, `ai_messages`) so chats survive reloads.

### 7.2 Tools
Read-only:
- `search_collection(query, filters)`: hybrid search (keyword + pgvector similarity) over catalog items and owned items. Returns ids and names, so the model can only reference items that exist.
- `match_catalog_item(name)`: fuzzy-match a name against the catalog (exact first, then trigram/embedding). Returns candidates with scores.
- `get_product(name_or_id)`
- `count_pending(kind)`: SQL count of stubs.
- `list_pending(limit)`
- `missing_paints(scheme_id)`

Write (create proposals only):
- `propose_add_product(name, contents: [{name, quantity}], acquired_at)`: resolves each line via matching, and returns which lines matched, which are new (to be created as stubs), and which are ambiguous.
- `propose_create_catalog_item(name, attributes)`
- `propose_update_status(owned_item_id, status, quantity)`
- `propose_shopping_list_change(paint_id, state)`

### 7.3 "I just bought a box" wizard flow
1. User message: "I got the Champions of Fenris box" and optionally pastes contents.
2. Model parses to `{name, quantity}` lines and calls `propose_add_product`.
3. The tool matches each line. For near matches (e.g. "Captain Dante" vs "Dante"), it returns candidates, and the assistant asks "same model?" instead of creating a duplicate.
4. The assistant reports matched and new items, and asks to create the missing ones as **stubs** (name only, `status: stub`, `created_via: wizard`).
5. The confirmation card lists everything that will be created (product, catalog items, owned items). Nothing is saved until approved.

### 7.4 Pending queue and suggestions
- The Pending page lists stubs with their `missing_fields`.
- "Suggest" calls the suggestion service: retrieve the 5-10 most similar **reviewed** catalog items (embedding similarity on name), include them in the prompt as examples of how this user fills fields, and ask the model for proposed values in structured JSON (faction, kind, tags). Present as a draft the user accepts, edits, or rejects per field.
- Every suggestion outcome writes a `suggestion_logs` row (suggested vs final value). This is the basis for per-field accuracy numbers and later fine-tuning.
- Batch mode: "review stubs" shows one stub at a time with the suggestion preloaded.

### 7.5 Knowledge questions
- Color theory and painting technique: answered by the model directly.
- Collection questions: via `search_collection`, then the model ranks and explains the shortlist (small local models degrade on long contexts, so never pass the whole inventory in the prompt).
- Faction scheme and lore facts: **deferred** (see Phase 6). When added, answers must be grounded in retrieved documents and cite them, and the vault must not contain prohibitions ("can NOT be painted X"), only canon facts with a source.

### 7.6 Eval harness
- `rake ai:eval` runs a YAML file of labeled cases against the configured model and prints a score table. Case types: box-description parsing (expected product contents), name matching (expected match / no match), collection questions (expected item ids appear in results), suggestion accuracy.
- Start with ~20 hand-written cases in `backend/spec/ai/eval_cases.yml` (synthetic names only). Add cases whenever the assistant makes a mistake.
- It must run against a mock provider in CI and against a real model on demand.

---

## 8. Frontend

**Screens**
1. **Collection**: list/grid of owned items with status filters, search, quantity, photo thumbnail. Detail view with status change and split dialog.
2. **Products**: boxes with their contents.
3. **Pending**: stub queue, `missing_fields` chips, per-field suggestion drafts, quick-review mode. A small badge with the count in the main navigation (no push notifications).
4. **Paints**: paint list with stock state, search, duplicate warning.
5. **Shopping list**: wishlist and bought toggles, designed for phone use in a store, cached for offline.
6. **Schemes**: photo with numbered pins (drag to place, tap to edit), linked recipes, "missing paints" panel.
7. **Recipes**: ordered paint steps.
8. **Assistant**: chat UI with streaming text, tool-activity indicators, and inline confirmation cards (approve / reject).
9. **Settings**: collection-type config (statuses), model/provider selection.

**Notes**
- Mobile-first layouts. This app is used with one hand over a painting desk.
- The pin editor is a self-contained component working on normalized coordinates, so it is resolution-independent.
- Typed API client generated from or kept in sync with the API contract.

---

## 9. Phases

Each phase ends with passing tests on both sides and a short note in the README on how to run it.

**Mapping to modules** (the module docs are the source of truth for scope):

| Phase | Module |
|---|---|
| 0 Scaffolding | [00 Foundation](modules/00-foundation.md) |
| 1 Core inventory | [01 Collection](modules/01-collection.md) |
| 2 Paints and shopping list | [02 Paint Vault](modules/02-paint-vault.md) |
| 4 Schemes and recipes | [03 Workbench](modules/03-workbench.md) (now built **before** the AI, and extended with painting projects) |
| 3 AI wizard and pending queue | [04 Assistant](modules/04-assistant.md) |
| 5 Natural-language search | [05 Discovery](modules/05-discovery.md) |
| 6 Later | [99 Later](modules/99-later.md) |
| (new) | [06 Home](modules/06-home.md), [07 Data & Settings](modules/07-data-settings.md) |

### Phase 0: Scaffolding
- Monorepo layout, `bin/dev`, README.
- Rails API + Postgres (with pgvector extension) + Solid Queue, Vue/Vite/TS + Pinia + Router, PWA plugin installed.
- Auth (login/logout), `accounts`, current-account scoping, and a test proving cross-account data cannot be read.
- PWA manifest with `name` and `short_name` both set to "Reliquary" (it must fit under a home-screen icon), plus placeholder icons.
- Root `README.md` titled "Reliquary", with the commands for both sides.
- CI config running both test suites and lint.

**Done when:** I can log in from the Vue app and see an empty collection page, via the same-origin proxy setup.

### Phase 1: Core inventory (no AI)
- `catalog_items`, `products`, `product_contents`, `owned_items`, photos, tags.
- CRUD API + screens for Collection and Products, with photo upload.
- Buying a product creates owned items from its contents. Split operation with the quantity-sum invariant.
- Pending queue (Phase 3 UI) is not needed yet, but `status`, `created_via` and `#missing_fields` exist.

**Done when:** I can add a box with contents by hand, see the owned items, change their status, and split a row.

### Phase 2: Paints and shopping list (Painting module)
- `paints`, `paint_stock`, shopping-list screen, duplicate warning.
- Offline-capable shopping list in the PWA.
- Paint data import: a rake task reading a CSV (`brand,name,range,hex`) into `paints`. Start from a small sample file.

**Done when:** I can install the PWA on my phone, mark paints as wishlist/bought, and see the list with no signal.

### Phase 3: AI wizard and pending queue
- `Ai::Assistant`, tool framework, `Proposal` + confirmation flow, chat UI with SSE.
- Tools: `match_catalog_item`, `propose_add_product`, `propose_create_catalog_item`, `count_pending`, `list_pending`.
- Pending page, `suggestion_logs`, suggestion service with example retrieval.
- Eval harness with the first ~20 cases.

**Done when:** I can say "I just bought the Champions of Fenris box, it has Logan Grimnar, Arjac Rockfist and 15 Wolf Guard Terminators", approve a confirmation card, and get matched items plus stubs. Then "how many models are pending?" returns the correct count.

### Phase 4: Schemes and recipes
- `recipes`, `recipe_steps`, `schemes`, `scheme_regions`.
- Pin editor component, recipe editor, "missing paints" with add-to-shopping-list action.

**Done when:** I can upload a photo, drop numbered pins, attach a recipe to each, and push the missing paints to my shopping list.

### Phase 5: Natural-language search and recommendations
- Embeddings for catalog items (background job on create/update), `search_collection` tool (hybrid), "what should I paint next?" with filters (size, quick win, character, status).

**Done when:** "what do I own that would work as Salamanders?" returns real items from my collection only, and the eval cases for search pass.

### Phase 6 (later, optional)
- Knowledge vault (document chunks with game/source tags, hybrid retrieval, citations).
- Store-catalog import into a **staging table** with bulk review (check site terms first; facts only, no images or copy).
- LoRA for the categorization task, only if `suggestion_logs` show enough reviewed data and it beats example-prompting in the eval.

---

## 10. Testing strategy

**Backend**
- **100% line coverage from day one** (SimpleCov). The suite fails below 100%, locally and in CI. Exclusions need a one-line reason in `.simplecov`.
- Model specs for invariants (quantity sums, completeness, account scoping).
- Request specs for every endpoint, including cross-account access attempts.
- Tool specs: each AI tool tested with fixed inputs. Write tools must be proven to create only a `Proposal` and not touch domain tables until approval.
- LLM calls always mocked in the default suite (WebMock + a fake provider). Real-model checks run only via `rake ai:eval`.

**Frontend**
- Vitest for stores and components (pin editor, split dialog, confirmation card).
- Playwright E2E for: login, add a box by hand, wizard flow with a mocked AI stream. (Shopping list offline is postponed with offline mode.)

**General**
- Seeds and fixtures use synthetic names and no real personal data.
- **Tests never touch development data** (2026-11-12): RSpec uses `reliquary_test`; Playwright runs on its own stack (`bin/e2e-server`, database `reliquary_e2e` rebuilt every run, ports 3300/5300).

---

## 11. Open decisions (do not decide without asking)

1. **Deployment and remote access.** To be discussed once the app works. Candidates: Tailscale (private access from the phone to a home machine), Cloudflare Tunnel (stable public URL), Kamal (deploy to a dedicated server). The app currently targets "runs on a home Mac, reached from a phone". The PWA requires HTTPS, so a stable URL is needed before installing it on the phone.
2. **Which machine runs the local models**, and which model sizes. Keep the provider configurable, with a cloud fallback possible.
3. **Which paint ranges to seed first** (Citadel, Vallejo, AK, etc.) and the source of the data.
4. **Which games the knowledge vault covers first** (Phase 6).

---

## 12. Working agreements for the implementation

- Work module by module (see `modules/README.md`), committing directly on `main` (no feature branches for now; a `develop` branch may come later, once there is a production install). Summarize what was done and what is left at the end of each module, in the module doc's "Implementation notes".
- **One module at a time.** Finish a module, then stop for the user's review before starting the next one, so questions and changes can come up along the way.
- Write tests with the code, not after.
- Keep migrations reversible, and never run destructive commands (drops, truncates, force pushes, mass deletes) without explicit confirmation from me.
- Ask before adding a dependency not listed here.
- If a requirement in this document conflicts with something you discover in the code, stop and ask rather than guessing.
