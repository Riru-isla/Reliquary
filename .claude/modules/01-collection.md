# 01 · Collection

**Status:** done
**Depends on:** 00

## Purpose
The database of my miniatures: which models exist, which boxes I have and what they contain, and how many of each model I own. **The collection records what I have, not what state it's in.** Painting progress lives in Workbench projects (module 03). The collection is not tied to one game or publisher (Warhammer, Infinity, Warcrow…).

## Glossary (UI ↔ code)
| UI name | Code / table | Meaning |
|---|---|---|
| **Model** | `CatalogItem` / `catalog_items` | **One individual miniature type**: "Intercessor", "Logan Grimnar", "Warcrow banner bearer". Loadouts and variants (sergeant, plasma gun) are not separate models; they are handled in Workbench. A box with two different miniatures holds two models. The code keeps the name `catalog_items`, because "model" already means something else in Rails. |
| **Box** | `Product` / `products` | Something sold, with contents (models × quantity). The same model can appear in many boxes. |
| **Owned** | `OwnedItem` / `owned_items` | How many of a model I own, and where they came from. |
| **Game** | `Game` / `games` | A game system (40K, Kill Team, Infinity, Warcrow…). A model belongs to exactly one. |
| **Faction / Subfaction** | `Faction`, `Subfaction` | A game's factions, and an optional subfaction level below them. |
| **Tag** | `Tag` / `tags` | Free tags, **shared across the whole app** (models, projects, schemes, recipes…). |

## User stories
- I bought a box: I add it with its contents, and the owned quantities go up.
- A box with two different miniatures (a cavalry model and an infantry banner bearer) becomes two models, so I can paint one and not the other.
- I see every model I own, one row each with my total, and from a model I see which boxes contain it.
- I filter by game, faction and subfaction. "All the Chaos units I own" returns everything under that faction, without typos splitting the results.
- I take photos of a model with my phone and attach them (several, from different angles).
- I add a model quickly with just a name and complete it later.

## Decisions
**2026-11-07**
1. **Tab layout:** the Collection tab has a switch at the top: **Owned | Boxes | Models**.
2. **Kind:** a fixed list: `character, infantry, cavalry, vehicle, monster, terrain, other` (i18n keys). Editable in module 07 later.
3. **Games are a table.** *(2026-11-10: a model belongs to **one** game, see decision 11.)*
4. **No painting status in the collection.** Status, split/merge, bulk changes and status history live in Workbench (module 03).

**2026-11-10** (replaces the earlier "faction tree of any depth")
5. **Fixed hierarchy: Game → Faction → Subfaction**, as three separate tables, for simple and fast queries.
   - A faction belongs to one game; a subfaction belongs to one faction.
   - A model has **one faction** and **an optional subfaction** (which must belong to that faction).
   - Anything more specific than a subfaction (a chapter, a regiment, a personal army) is a **tag**.
6. **Factions can only be used with their own game's models.** A "PanOceania" faction (Infinity) can never be set on a Warhammer model.
7. **Everything starts empty.** No seeded games or factions, and nothing specific to one game or publisher. Lists are built as I go.
8. **Easy creation in the frontend:** creating a subfaction happens in one form: pick (or create inline) the game and faction, type the subfaction name, done. No hopping between three screens. A management screen under More allows renaming and editing aliases.
9. **Owned view: one row per model** with the total quantity. The model detail shows the individual purchases and the boxes that contain the model.
10. **Removing owned miniatures** (sold, lost, given away): from the collection screens, with an **optional reason**. Every removal writes a row to an audit table. *(2026-11-11: part of a purchase can be removed, see decision 12.)*

**2026-11-11**
12. **Partial removal:** removing some miniatures from a purchase (sold 3 of the 10 from one box) lowers that purchase's quantity. Removing all of them soft-deletes the purchase. Both write an `audit_events` row with the quantity removed and the optional reason. Quantities are never edited directly; a change always goes through a removal.

**2026-11-12** (small calls made while building, approved by default)
13. A model that became `reviewed` stays reviewed, even if it later loses its photo or classification. It never goes back to `stub` on its own.
14. Game, faction, subfaction and tag names are unique ignoring case ("Chaos" = "chaos"). Model names don't have to be unique; spotting duplicates is the assistant's job (module 04).
15. A model still owned can't be deleted. Deleting a box keeps the purchases that came from it (they keep pointing at the box as their origin).
16. The model page has an "Add purchase" action for loose miniatures bought without a box.
11. **One game per model.** Reliquary is a painting companion with no game rules, so the game only organizes and filters. Models usable in several games (Kill Team, Horus Heresy) go under one game, plus a tag (for example `kill-team`). Moving to several games per model later would be a contained migration (join table + backfill).

## Data model
Supersedes PLAN.md section 5 where they differ. All tables have `account_id` and timestamps. "Discardable" means soft delete with `discarded_at`.

| Table | Key columns | Notes |
|---|---|---|
| `games` | `name`, `aliases` (string array), `discarded_at` | Unique name per account |
| `factions` | `game_id`, `name`, `aliases`, `discarded_at` | Unique name per game |
| `subfactions` | `faction_id`, `name`, `aliases`, `discarded_at` | Unique name per faction |
| `catalog_items` | `name`, `kind`, `game_id` (nullable while a stub), `faction_id` (nullable), `subfaction_id` (nullable), `properties` (jsonb), `status` (`stub`/`reviewed`), `created_via`, `reviewed_at`, `discarded_at` | `embedding` comes in module 05 |
| `products` | `name`, `sku`, `source_url`, `properties` (jsonb), `last_verified_at`, `discarded_at` | as PLAN.md (`attributes` is reserved by Active Record, hence `properties`) |
| `product_contents` | `product_id`, `catalog_item_id`, `quantity` | as PLAN.md |
| `owned_items` | `catalog_item_id`, `product_id` (nullable), `quantity`, `acquired_at`, `notes`, `discarded_at` | **One row per purchase.** No status. Total owned = sum of non-discarded rows. Quantity only goes down through a removal (decision 12). |
| `audit_events` | polymorphic `subject`, `action` (for example `removed`), `reason` (nullable), `data` (jsonb snapshot), `created_at` | Generic audit log, reusable by other modules |
| `photos`, `photo_links` | | see "Photos" |
| `tags`, `taggings` | `tags.name` (unique per account); polymorphic `taggings.taggable` | One shared tag list for the whole app |

`aliases` (for example "CSM") help search and AI matching.

**Completeness** (`CatalogItem#missing_fields`): a model is complete when it has a name, a photo, a game and a faction. Stubs become `reviewed` automatically when nothing is missing after an update.

## Photos (decided 2026-11-10)
Photos are a **standalone entity**, not a property of one record. They are built here because Collection is the first module that needs them.
- `photos`: `account_id`, Active Storage file, `caption`, `taken_at` (from the file's metadata when available), `stage` (optional: the painting status the photo shows), `discarded_at`.
- `photo_links`: `photo_id`, polymorphic `subject`, `position`. One photo can be linked to several records without uploading it twice.
- **Linkable for now:** models (this module), and in module 03: projects, project items, scheme parts and individual miniatures. In v1 a new photo is linked to the record on screen when it was taken (no picker). Other record types come later (module 99).
- Any linked record can have many photos, ordered by `position`.
- **Privacy:** location data (GPS) is stripped from image metadata on upload.
- Uploads open the phone camera directly; libvips makes resized variants (thumbnail, medium, full).

## API
REST under `/api/v1` for `games`, `factions`, `subfactions`, `catalog_items`, `products`, `product_contents`, `owned_items`, `photos`, `tags`, plus:
- `POST /products/:id/acquire` with `{ acquired_at }`: creates one owned item per content line, as a snapshot.
- `GET /catalog_items?game_id=&faction_id=&subfaction_id=&kind=&tag=&q=`
- `GET /catalog_items/pending`: stubs with their `missing_fields` (the queue UI is in module 04).
- `GET /owned_summary`: one row per model with total quantity, name, game, faction, subfaction and thumbnail.
- `POST /owned_items/:id/remove` with `{ quantity, reason }` (reason optional): lowers the purchase's quantity, or soft-deletes it when the whole quantity is removed, plus an `audit_events` row. `quantity` must be between 1 and the current quantity.
- `POST /subfactions` accepts an existing `faction_id`, or a nested new faction (and new game) in the same request, for the one-form creation flow.

## Screens
1. **Owned:** one row/card per model with its total quantity. Filters: game, faction, subfaction, kind, tags. Search by name. Grid/list toggle.
2. **Boxes:** list of products; detail shows the contents and an "I bought this" (acquire) action.
3. **Models:** every model, including stubs (with a "stub" badge and a missing-fields hint).
4. **Model detail:** photos, kind, "Game › Faction › Subfaction", tags, owned total with its purchases (remove some or all of a purchase, with a reason), and the boxes that contain it.
5. **Add/edit box:** contents rows with a model autocomplete. Typing a new name creates a stub inline.
6. **Add/edit model:** name, kind, game, faction and subfaction pickers (each filtered by the level above, with inline "create new"), photos, tags.
7. **Games & factions management** (under More): one form to create a subfaction with its game and faction picked or created inline; rename; edit aliases.
8. **Photo upload:** opens the phone camera directly.

## Business rules
- Acquire is a snapshot: later edits to a product never change existing owned items.
- Never derive one product's contents from another's.
- A model's subfaction must belong to its faction.
- A model's faction must belong to the model's game.
- Removing a game, faction or subfaction that is still in use is blocked. Removal is a soft delete.
- Removing owned miniatures always writes an `audit_events` row (quantity removed, reason optional). A removal can't exceed the purchase's quantity.
- Soft delete everywhere.

## Out of scope
- Painting status, projects, variants/loadouts and status history: module 03.
- AI wizard, pending-queue UI and suggestions: module 04.
- Semantic search: module 05 (this module has name search plus filters).
- Seeded games or factions.

## Open questions
None. All resolved on 2026-11-10.

## Done when
- [x] I can add a box with two different models, acquire it, and see both owned totals go up.
- [x] I can create a game, faction and subfaction in one form, assign them to a model, and filter by each level.
- [x] A faction from another game cannot be assigned to a model (validation error).
- [x] Removing some or all of a purchase asks for a quantity and an optional reason, lowers the total, and writes an audit row.
- [x] Photo upload works from a phone.
- [x] Model specs for the snapshot rule, the faction/game rules and completeness. Request specs for every endpoint, including cross-account attempts.
- [x] Playwright: "add a box by hand".

## Review change: the attention bell (agreed 2026-11-15)
Quick stubs (made from the Workbench or a box form) need a gentle reminder that they can be completed. Agreed with the user; desktop only for now (the phone layout comes later).
- **Navigation (desktop rail):** Collection, Paints, Workbench stay at the top; **More** moves to the bottom of the rail and shares that row with a **bell**. On phones nothing changes yet (More stays in the tab bar, no bell).
- **The dot:** when anything needs attention, the bell shows a **small yellow dot**: no number, no red, nothing flashing (the user finds loud badges distracting).
- **The list:** clicking the bell opens a panel, "Needs your attention", **grouped by section** (Models now; Boxes, Schemes… later, when they get rules). Each entry shows the name and what's missing, and opens that record's page. Empty sections are hidden; with nothing left it says so. A section lists up to 20 entries and says how many more there are.
- **Models rule:** a model needs attention while it's a **stub** (missing any of name, photo, game, faction, as today). Completing it promotes it to `reviewed` on save or photo upload (existing rule, decision 13), which removes it from the list.
- **On the model's page and form:** each missing field gets a **small yellow dot** with an explanation on hover/focus: what's needed to complete the model and that it then leaves the reminders.
- **API:** `GET /attention` → `{ data: { total, sections: [{ key, total, items: [{ id, name, missing_fields }] }] } }`. Sections are a fixed list in code, so new ones are added without changing the shape.
- Module 04's "count badge in the navigation" becomes this dot; its pending queue and suggestions will be reachable from the Models section.

**Built (2026-11-15):**
- Backend: `Attention` (app/services) with a `SECTIONS` map (only `models` for now: kept stubs, newest first, up to 20 listed + full `total`); `GET /api/v1/attention`. Empty sections are returned and hidden by the UI.
- Frontend: `AttentionBell` (bell + yellow dot, label "Alerts", PrimeVue Popover panel; entries are plain links so they can open in a new tab), `stores/attention` (refreshed on every route change and after a photo upload; a failed refresh keeps the last state silently), `AttentionDot` (yellow dot with a PrimeVue tooltip; `role="img"` + `aria-label` for screen readers; the Tooltip directive is now registered app-wide). Token `--app-attention` (yellow-500 light / yellow-400 dark).
- Dots: model page (classification line for game/faction, Photos heading), model form (Game and Faction labels through `HierarchyFields`' new `attention` prop, plus "Photos are added on the model's page"). They disappear live as the fields are filled. Completing a stub (form save or photo upload) shows "{name} is complete and left your alerts".
- Fixed while building: the model edit form could overwrite a game/faction picked before the model finished loading; the form now appears once loaded.
- Tests: request spec (order, other accounts, discarded, limit, empty, auth), Vitest for the bell (dot, label, sections, "And N more", navigation, failed refresh), the dots (page, form, live updates, reviewed models), the nav layout; Playwright: stub → bell → page dots + tooltip → game/faction inline → photo → gone from the bell (desktop).
- Note: the app's accent color is also yellow (buttons), so the dot uses the same family; it can be changed in one token if it blends in too much.

## Review change: photos on boxes (agreed and built 2026-11-15)
The user wanted box art and contents photos on boxes (e.g. a big box with two factions and scenery, whose art shows everything).
- Backend: `Product` is `Photographable`; `POST /photos` accepts `subject_type: "Product"`; `ProductSerializer` adds `photos` and `thumbnail_url` (first photo).
- Box page: a Photos section first, with the first photo (the box art) shown large; others as thumbnails. Boxes list: the first photo as the row thumbnail (placeholder icon without one).
- `PhotoGallery` component, shared by the model and box pages (thumbnails open the full image; delete after confirming; "Add photo").
- Not done (open question to the user): when a project starts from a box, should the box art become the project's cover?

## Implementation notes
Built on 2026-11-12.

**Backend**
- Tables as in "Data model". `catalog_items.properties` / `products.properties` (not `attributes`, reserved by Active Record). Check constraints: quantities > 0, `catalog_items.status` in (stub, reviewed). Unique names use expression indexes on `lower(name)` among kept rows. Trigram indexes on model and box names.
- Shared concerns: `AccountOwned` (`belongs_to :account` plus `validates_same_account`), `Discardable` (soft delete; `discard` returns false with `errors[:base] in_use` when a model's `discardable?` refuses), `Taggable` (`tag_names=` creates missing tags), `Photographable`, `NamedWithAliases`.
- Hierarchy rules are model validations: `wrong_game` (faction not in the model's game), `wrong_faction`, `other_account`. Controllers also look up every id through `Current.account`, so another account's id answers 404.
- `CatalogItem#missing_fields` (name, photo, game, faction); a stub is promoted to `reviewed` in `before_save`, and by `refresh_status!` after a photo is linked.
- `Product#acquire!` creates one owned item per content line (snapshot). `OwnedItem#remove!(quantity:, reason:)` lowers or discards the purchase and writes an `audit_events` row with `quantity_removed`, `quantity_before`, `catalog_item_id`, `product_id`.
- API as specified, with these shapes: create/update payloads are wrapped (`{ catalog_item: {...} }`); `PATCH /products/:id` with `contents: [{ catalog_item_id, quantity }]` replaces the whole contents list (`ProductContentsReplacement`); `POST /owned_items/:id/remove { quantity, reason }`; `POST /subfactions` takes `faction_id`, or `faction: { name, game_id | game: { name } }`, reusing a faction or game typed by an existing name (`SubfactionCreation`). Filters on `/catalog_items` and `/owned_summary`: `game_id, faction_id, subfaction_id, kind, status, tag (id), q`. `q` matches the model name and the name or aliases of its game, faction or subfaction. Error codes added: `in_use`, `empty_box`, `invalid_quantity`, `invalid_file`.
- Tags have no soft delete (the data model has no `discarded_at`); only unused tags can be deleted. Box content lines are plain deletes (a fact about the box, not data I own).
- Photos: `POST /photos` (multipart: `file`, `subject_type` = `CatalogItem`, `subject_id`, optional `caption`, `stage`). `PhotoUpload` reads the EXIF date into `taken_at`, applies the EXIF orientation, shrinks anything over 4096 px, flattens transparency, converts to sRGB, and re-encodes as JPEG with **no metadata**, so GPS never reaches storage. Specs build a real EXIF JPEG (date, GPS, orientation) to prove it. JPEG, PNG, WebP and HEIC accepted, up to 25 MB. Variants `thumb` (320, cropped), `medium` (1024), `full` (2048), served through `/rails/active_storage/...` (proxied by Vite). Photo URLs are signed but not tied to the login session; fine on a private tailnet, revisit with deployment.
- 139 specs, 100% line coverage (branch 95%: the untaken branches are "parent missing" guards).

**Frontend**
- Collection tab: `Owned | Boxes | Models` switch kept in the URL (`?view=boxes`). Search plus a filter panel (game, faction, subfaction, kind, tag); owned list/grid toggle remembered per device.
- Screens: model detail (photos with camera upload, classification, tags, purchases with "Remove" and "Add purchase", boxes), model form (game › faction › subfaction pickers with inline "add new", tags as chips with free entry), box detail ("I bought this" with a date), box form (lines via a model search that offers "New model “…”" and creates the stub on the spot), Games & factions under More.
- `useHierarchyStore` caches games, factions and subfactions for every picker. `usePagedList` drives "Load more" lists and ignores stale responses. `useNotify` shows toasts with translated error codes.
- Photo input uses `capture="environment"`, so phones open the camera directly (as specified); on a computer it opens the file picker.
- All text in `collection.*` (English and Spanish). 114 Vitest tests. Playwright: "add a box by hand, buy it, see what I own, remove part of a purchase", on desktop and phone viewports.

**Found and fixed while testing in a real browser**
- Solid Queue's worker and dispatcher had been crashing with SIGSEGV since module 00 (5,000+ restarts): libpq's GSSAPI setup on macOS crashes forked processes. Fixed with `gssencmode: disable` in `database.yml`.
- Vite discovered some libraries only when a screen first loaded and reloaded the page, wiping the form being typed. Fixed with `optimizeDeps.entries` scanning all sources at startup.
- The Games & factions form couldn't create anything while no games existed; the filter panel's game list was empty because nothing loaded it; the filter count badge never showed. All fixed, with tests.
- The login rate limit is now `config.x.login_attempts_per_3_minutes` (10; 100 in development, so repeated end-to-end runs don't lock the demo user out).

**Phone check (2026-11-12)**
- The user took a photo from an iPhone through Tailscale (model "Bell Ringer"): the camera opened directly, the photo was stored as a 3024×4032 JPEG with no metadata left, and the stub turned `reviewed`. `taken_at` is empty because iOS Safari removes EXIF from direct camera captures; the upload time is kept in `created_at`.

**Follow-ups**
- (Resolved 2026-11-12) Early test runs left synthetic data in the demo account; it was cleared with `reliquary:demo_reset`, and Playwright now runs on its own database (`bin/e2e-server`), so this can't happen again.
- PrimeVue's +/− quantity buttons are hidden from screen readers by design; the number field itself is the accessible control.
