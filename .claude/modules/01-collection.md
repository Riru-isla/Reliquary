# 01 · Collection

**Status:** building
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
- [ ] I can add a box with two different models, acquire it, and see both owned totals go up.
- [ ] I can create a game, faction and subfaction in one form, assign them to a model, and filter by each level.
- [ ] A faction from another game cannot be assigned to a model (validation error).
- [ ] Removing some or all of a purchase asks for a quantity and an optional reason, lowers the total, and writes an audit row.
- [ ] Photo upload works from a phone.
- [ ] Model specs for the snapshot rule, the faction/game rules and completeness. Request specs for every endpoint, including cross-account attempts.
- [ ] Playwright: "add a box by hand".

## Implementation notes
_To be filled in._
