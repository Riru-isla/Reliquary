# 01 · Collection

**Status:** deep-dive
**Depends on:** 00

## Purpose
The database of my miniatures: which models exist, which boxes I have and what they contain, and how many of each model I own. **The collection records what I have, not what state it's in.** Painting progress (built, primed, done…) lives in Workbench projects (module 03).

## Glossary (UI ↔ code)
| UI name | Code / table | Meaning |
|---|---|---|
| **Model** | `CatalogItem` / `catalog_items` | A kind of miniature that exists ("Intercessor", "Logan Grimnar"). The code keeps the name `catalog_items`, because "model" already means something else in Rails (ActiveRecord models). |
| **Box** | `Product` / `products` | Something sold, with contents. |
| **Owned** | `OwnedItem` / `owned_items` | How many of a model I own, and where they came from. |
| **Faction** | `Faction` / `factions` | A faction or subfaction (a tree). |
| **Game** | `Game` / `games` | A game system (40K, Kill Team…). |

## User stories
- I bought a box: I add it with its contents, and the owned quantities go up.
- I see every model I own, with how many I have, and can filter by faction (including all its subfactions) and by game.
- I take photos of a model with my phone and attach them (several, from different angles).
- I add a model quickly with just a name and complete it later.
- "Give me all the Chaos units I own" returns everything under Chaos, whichever subfaction, without typos splitting the results.

## Decisions (2026-11-07)
1. **Tab layout:** the Collection tab has a switch at the top: **Owned | Boxes | Models**. ("Models" was "Catalog" in earlier drafts.)
2. **Kind:** a fixed list per collection type: `character, infantry, cavalry, vehicle, monster, terrain, other`. These are i18n keys, not display text.
3. **Factions are a table, not free text,** forming a self-referencing tree (`parent_id`), for example *Imperium → Adepta Sororitas*, or *Chaos → Chaos Space Marines*. This prevents typos ("CSM" vs "Chaos Spce Marines") and lets a query on a faction include all its descendants. The tree can have any depth.
4. **Games are a table too, and a model can belong to several** (Kill Team and 40K models are usually interchangeable), via a join table.
5. **No painting status in the collection.** Owned items have no status. Split, merge, bulk status changes, status history and painting-status filters all move to Workbench projects (module 03).

## Data model
Supersedes PLAN.md section 5 where they differ. All tables have `account_id` and timestamps. "Discardable" means soft delete with `discarded_at`.

| Table | Key columns | Notes |
|---|---|---|
| `catalog_items` | `name`, `kind`, `faction_id` (nullable), `attributes` (jsonb), `status` (`stub`/`reviewed`), `created_via`, `reviewed_at`, `discarded_at` | `embedding` comes in module 05 |
| `factions` | `name`, `parent_id` (nullable, self-reference), `aliases` (string array) | Unique name per parent. `aliases` (for example "CSM") help search and AI matching. Discardable. |
| `games` | `name`, `aliases` | Unique name. Discardable. |
| `catalog_item_games` | `catalog_item_id`, `game_id` | Unique pair. |
| `products` | `name`, `sku`, `source_url`, `attributes`, `last_verified_at`, `discarded_at` | as PLAN.md |
| `product_contents` | `product_id`, `catalog_item_id`, `quantity` | as PLAN.md |
| `owned_items` | `catalog_item_id`, `product_id` (nullable), `quantity`, `acquired_at`, `notes`, `discarded_at` | **One row per acquisition** ("10 Intercessors from box X, on this date"). **No `status` column.** Total owned for a model is the sum of its rows. |
| `photos`, `photo_links` | | see "Photos" below |
| `tags`, `taggings` | | as PLAN.md |

**Completeness** (`CatalogItem#missing_fields`): a model is complete when it has a name, a photo, a faction and at least one game. Stubs become `reviewed` automatically when nothing is missing after an update.

**Faction queries:** `Faction#self_and_descendant_ids` uses a recursive CTE. Filtering by "Chaos" includes every faction below it.

## Photos (decided 2026-11-10)
Photos are a **standalone entity**, not a property of one record. They are a core part of the app and are built here, because Collection is the first module that needs them.
- `photos`: `account_id`, Active Storage file, `caption`, `taken_at` (from the file's metadata when available), `stage` (optional: the painting status the photo shows, for example `primed`), `discarded_at`.
- `photo_links`: `photo_id`, polymorphic `subject`, `position`. **One photo can be linked to several records** (a finished bike shot belongs to the miniature and to the "Bike" part) without uploading it twice.
- **Linkable for now:** catalog items (Models, this module), and in module 03: projects, project items (kits in a project), scheme parts and individual miniatures. In v1 the app links a new photo to the record on screen when it was taken (no picker). Other record types (boxes, recipes…) come later.
- Any linked record can have **many** photos (angles, stages), ordered by `position`.
- **Privacy:** location data (GPS) is stripped from the image metadata on upload. Phone photos taken at home would otherwise store the home address.
- Uploads open the phone camera directly; libvips makes resized variants (thumbnail, medium, full).

## API
REST under `/api/v1` for `catalog_items`, `products`, `product_contents`, `owned_items`, `factions`, `games`, `photos`, `tags`, plus:
- `POST /products/:id/acquire` with `{ acquired_at }`: creates one owned item per content line, as a snapshot.
- `GET /catalog_items?faction_id=&game_id=&kind=&q=`: the faction filter includes descendants.
- `GET /catalog_items/pending`: stubs with their `missing_fields` (the queue UI is in module 04).
- `GET /factions` returns the tree (nested, or flat with `parent_id`, to be decided during implementation; small either way).
- Owned view: `GET /owned_summary`, one row per model with the total owned quantity, name, faction, games and thumbnail. Per-acquisition rows are available on the model detail.

## Screens (to finish in this deep-dive)
1. **Owned:** one row/card per model with its total quantity. Filters: faction (tree picker), game, kind. Search by name. Grid/list toggle.
2. **Boxes:** list of products; detail shows the contents and an "I bought this" (acquire) action.
3. **Models:** every catalog item, including stubs (with a "stub" badge and a missing-fields hint).
4. **Model detail:** photos, kind, faction path ("Chaos › Chaos Space Marines"), games, tags, owned total with its acquisition history, and the boxes that contain it.
5. **Add/edit box:** contents rows with a model autocomplete. Typing a new name creates a stub inline.
6. **Add/edit model:** name, kind, faction picker (tree, with "create new under…"), games (multi-select), photos, tags.
7. **Factions and games management:** create, rename, move in the tree, set aliases. Probably under More/Settings.
8. **Photo upload:** opens the phone camera directly; server-side resizing with libvips.

## Business rules
- Acquire is a snapshot: later edits to a product never change existing owned items.
- Never derive one product's contents from another's.
- A faction cannot be its own ancestor (no cycles).
- Removing a faction or game that is still in use is blocked (or asks to reassign first). Removal is a soft delete.
- Soft delete everywhere.

## Out of scope
- **Painting status, projects, split/merge and status history:** module 03.
- AI wizard, pending-queue UI and suggestions: module 04.
- Semantic search: module 05 (this module has name search plus filters).

## Open questions
- [ ] **One faction per model, or several?** Some models fit more than one army (for example agents that join several Imperial armies, or Chaos daemons). Option A: a single `faction_id` (simplest). Option B: a join table, like games.
- [ ] **Starting faction and game lists:** start empty and create them as I go, or seed a small starter tree? It must not be official/copied data; I would type it or approve it.
- [ ] **Owned view grouping:** is one row per model (with the total) right, or should acquisitions show separately in the list?
- [ ] **Can an owned quantity be reduced** (sold, lost, given away)? As a soft-deleted acquisition, or a negative adjustment row?
- [ ] **Factions and games management:** its own screen, or only inline "create new" from the pickers?

## Done when
- [ ] I can add a box with contents by hand, acquire it, and see the owned totals go up.
- [ ] I can create a faction tree, assign factions and multiple games to models, and filter by a parent faction to get all its descendants.
- [ ] Photo upload works from a phone.
- [ ] Model specs for the snapshot rule, faction descendants, no cycles, completeness. Request specs for every endpoint, including cross-account attempts.
- [ ] Playwright: "add a box by hand".

## Implementation notes
_To be filled in._
