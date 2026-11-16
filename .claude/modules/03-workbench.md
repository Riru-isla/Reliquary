# 03 · Workbench

**Status:** building (03a in review; 03b-1 Notes & photos built 2026-11-15, in review; 03b-2 later)
**Depends on:** 01 (owned and catalog items), 02 (paints)

## Purpose
My painting project manager. I start painting a miniature (or a squad), decide its colors with recipes pinned on a photo, see which paints I'm missing, and track my progress until it's done.

## What PLAN.md already defines
- `recipes` + `recipe_steps`: an ordered list of steps with paints (PLAN.md's fixed `technique` is replaced by free-text step descriptions, see below).
- `schemes`: a scheme for a catalog item, with a photo.
- `scheme_regions`: numbered pins on the photo (normalized x/y), each with a label and an optional recipe.
- Missing paints for a scheme, with a one-click "add to shopping list".
- Pin editor: a self-contained component working on normalized coordinates.

## Data model (consolidated, authoritative)
All tables have `account_id` and timestamps. The sections below explain the reasoning behind each decision.

| Table | Key columns | Notes |
|---|---|---|
| `painting_projects` | `name`, `notes`, `status` (`planned`/`started`/`done`), `started_at`, `finished_at`, `cover_photo_id`, `discarded_at` | Status is set by hand only |
| `project_items` | `painting_project_id`, `catalog_item_id`, `quantity`, `scheme_id` (nullable), `position` | A "kit" card in the project |
| `project_miniatures` | `project_item_id`, `name` (default "#1"…), `status` (`in_box`/`assembled`/`primed`/`wip`/`done`), `scheme_id` (nullable override of the item's scheme), `finished_at` | Created from the item's quantity |
| `miniature_status_changes` | `project_miniature_id`, `from_status`, `to_status`, `changed_at` | Status history (audit) |
| `schemes` | `catalog_item_id`, `name`, `notes`, `family_id`, `derived_from_id`, `version_number`, `change_note`, `locked_at` | Versioned (see "Versioning") |
| `scheme_parts` | `scheme_id`, `parent_id`, `name`, `position`, `recipe_id` (nullable), `notes` | Tree of any depth |
| `part_pins` | `photo_id`, `scheme_part_id`, `x`, `y` (0–1) | Pins on a part's photo pointing to child parts |
| `recipes` | `name`, `notes`, `family_id`, `derived_from_id`, `version_number`, `change_note`, `locked_at` | Account-wide library, versioned |
| `recipe_steps` | `recipe_id`, `position`, `description` (free text, optional), `mix_unit` (`drops`/`parts`/`percent`, nullable), `notes` | Shown as "Step 1, Step 2…" |
| `recipe_step_paints` | `recipe_step_id`, `paint_id`, `amount` (decimal, nullable), `position` | One paint = a plain step; several = a mix |
| `notes` | `body`, polymorphic `subject`, `status` (`open`/`converted`/`archived`), `recipe_id`, `discarded_at` | Quick notes |
| `note_paints` | `note_id`, `paint_id`, `position` | Linked paint tokens |
| `taggings` | (module 01's polymorphic tags) | Manual tags on projects, parts, schemes and recipes |

**Locking rule:** a scheme or recipe version gets `locked_at` when any miniature with status `done` uses it (directly, or through a scheme part). Editing a locked version creates a new version.

## Moved here from Collection (decided 2026-11-07)
**The collection records what I own; projects record what state it's in.** Owned items have no painting status. Everything about painting progress lives here:
- **Statuses** (`in_box, assembled, primed, wip, done`, see "Status (decided)"): on the models *inside a project*. A project can mark all 5 Intercessors as primed, or only 2.
- **Equivalents of split/merge:** handled by how a project tracks its models (see the open questions).
- **Bulk status changes:** within a project.
- **Status history / audit:** every status change is recorded with its date, the old and new status, and the quantity. This feeds progress views and Home's recent activity.
- **"Unstarted" (the pile of shame)** is derived: owned quantity minus the quantity in projects. It is not a stored status.

## Decisions (2026-11-10)
- **A project is a named folder for a painting goal**, of any size: "Paint this character", "Space Marines battlebox", "1000 points of White Scars".
- **A project contains project items:** a kit/model (catalog item) plus a quantity. For example: Intercessors × 5, Outriders × 10, Land Speeder × 1.
- **A project is not tied to a box (product).** Its items can come from any owned models, including the backlog, or from a box just bought.

| Table | Key columns |
|---|---|
| `painting_projects` | `name`, `notes`, `status`, `started_at`, `finished_at`, `discarded_at` |
| `project_items` | `painting_project_id`, `catalog_item_id`, `quantity` |

Also decided:
- "Start a project from a box" is a shortcut in the wizard that pre-fills items from the box contents, with no link to the box.
- **No check against owned quantities in v1:** a project can include any number of miniatures, with no warning. How projects, the collection, Paint Vault and the shopping list cross-check each other is decided later (module 99).
- One level of projects only (no projects inside projects) in v1.
- Points are not calculated (PLAN.md non-goal); "1000 points" is just part of the name.

## Parts, schemes and recipes (2026-11-10, being refined)
Proposed structure (the scheme/project split is still being confirmed with the user):
- **Parts:** sub-assemblies and paint areas are the same thing, a self-referencing tree (`scheme_parts.parent_id`) of any depth. For example: Rider → Armour / Undersuit / Leather; Bike → Armour / Engine; Base. Any part can have photos and a recipe.
- **Scheme:** how I paint one kit. Code and table name: `Scheme` / `schemes` (decided 2026-11-10). The UI label is free to differ (for example "Painting guide"); it is only an i18n string, decided during the screen design. It belongs to a catalog item and holds the parts tree. Project items point to a scheme, so 10 Outriders share one scheme, and the same scheme can be reused across projects.
- **Pins:** a photo is attached to a part, and its pins point to child parts (`part_pins`: `photo_id`, `scheme_part_id`, `x`, `y`). This replaces PLAN.md's `scheme_regions`.
- **Recipes are an account-wide library.** Several parts can use the same recipe (rider armour and bike armour), so it is written once.

**Recipe usage and tags (decided):** "where did I use this recipe" and the recipe's tags (game, faction, subfaction, kit tags) are **derived** through recipe → parts → scheme → catalog item → projects, never copied onto the recipe. Manual tags on recipes are allowed. A cached or materialized version may be added later for search speed, but it is always computed.

**Mixes (decided requirement):**
- A recipe step can contain one or several paints (vault entries, including mediums and water), each with an amount.
- Mixes can be entered as drops (`3 drops red, 2 drops blue`), percentages (`40/60`) or parts (`1:3`). The app stores the proportions plus the format used for input, and shows the input format by default.
- A toggle converts to any other format. When the ratio is awkward, it shows both the exact ratio and the nearest simple one (for example 30/70 → "3 : 7 exactly, or about 1 : 2").
- The color swatch "mixer preview" is deferred to module 99.

**Quick capture (decided requirement, implementation later):** recording colors mid-painting must take seconds. Proposal: a one-tap "quick note" per project where I type free text (`red cape: red 1, red 2, red 3, brown shade`) with paint autocomplete from Paint Vault, keeping unknown names. Later, the note is turned into a structured recipe on a part, by hand or by the assistant as a proposal to confirm. Voice capture comes with module 04.

**Status (decided):** one general list: `in_box, assembled, primed, wip, done` (i18n keys), editable in module 07 later. No per-part status for now; add it only if real use shows a need. The status lives on each individual miniature (see "Miniatures" below).

**Versioning of schemes and recipes (decided 2026-11-10):**
- Every version is its own record, with `derived_from_id` and a `change_note` ("switched to Vallejo"). All versions share a `family_id` (the root). A family can be linear or branch (v3-Vallejo and v3-AK both current).
- A version is **locked** once any miniature with status `done` uses it. Editing a locked version creates a new version automatically; unlocked versions are edited in place.
- Each miniature records the exact scheme version (whose parts point to exact recipe versions) it was painted with. Finished miniatures never change.
- New versions are adopted on request: "Update guide X and its N in-progress miniatures to v3?" Done miniatures are never offered.
- A scheme version whose parts use a newer recipe version becomes a new scheme version, if the old one is locked.
- Views: version history / family tree for a recipe or scheme; "where used" across the whole family.

**Shelf story (target use case):** from a finished miniature → its photos → "Painted with: guide vN" → exact recipe versions → "Paint another like this" (starts a new project with that guide) → family view showing how the recipes evolved since.

**Miniatures (decided):** a project item's quantity creates individual miniature records (`project_miniatures`: `project_item_id`, `status`, `scheme_version_id`, `finished_at`), each with its own status, photos and history, with bulk status changes.

## Resolved feature list (2026-11-10)
- [x] Progress photos: photos with `stage` and `taken_at` on projects, kits, parts and miniatures (a gallery view is module 99).
- [x] Several projects active at once: yes, through the Active filter on the projects list.
- [x] One record per individual miniature, with its own status (see "Miniatures").
- [x] Schemes are reusable across projects; recipes form a shared library; both are versioned.
- [x] Not-owned paints in a recipe: offered for the wishlist when saving.
- [x] Statuses: `in_box, assembled, primed, wip, done`, editable in module 07.
- [ ] ~~Progress per region~~: not in v1 (no per-part status).
- [ ] ~~Project status driving miniature or owned status~~: no, project status is manual.
- [ ] ~~Session log~~: not in v1; quick notes cover the main need.

## Open questions
None. All resolved on 2026-11-10:
- **Owned quantity:** no warning or check in v1 (see "Also decided").
- **No fixed techniques.** Steps are shown as "Step 1, Step 2, Step 3…", each with an optional free-text description ("grey gradient", "slapchop", "edge highlight"). Any painting style fits.
- **Project dates:** `started_at` is recorded when I set the project to `started`, and `finished_at` when I set it to `done`. Both are editable. While in progress, the start date is shown discreetly (not prominent, so it doesn't feel like pressure). When the project is done, it shows the days elapsed ("Painted in 23 days").

## Screens (deep-dive in progress, 2026-11-10)

Navigation: **Workbench tab → Projects list → Project → Painting screen** (one kit inside a project).

### 1. Projects list (Workbench tab home)
```
┌─────────────────────────────────┐
│ Workbench                    [+]│  ← create project
│ [Active] [Planned] [Done] [All] │  ← filter chips
├─────────────────────────────────┤
│ [img] White Scars 1000 pts      │
│       16 miniatures · 3 done    │
│       ▓▓▓░░░░░░░  Active        │
├─────────────────────────────────┤
│ [img] Chaplain (weekend)        │
│       1 miniature · Done        │
└─────────────────────────────────┘
```
- One row per project: name, cover photo thumbnail, miniature count, progress, status.
- Default order: most recently worked on first.

### 2. Project view
```
┌─────────────────────────────────┐
│ ← White Scars 1000 pts      [⋯] │
│ ▓▓▓░░░░░░░ 3/16 done            │
├────────────────┬────────────────┤
│ [   photo   ]  │ [   photo   ]  │
│ Outrider       │ Intercessor    │
│ ×10 · 2 done   │ ×5 · Primed    │
├────────────────┼────────────────┤
│ [   photo   ]  │ [  + Add   ]   │
│ Land Speeder   │    models      │
│ ×1 · WIP       │                │
└────────────────┴────────────────┘
```
- A grid of the project's kits (project items): photo, name, quantity and status summary.
- "Add models" picks kits from the collection, with a quantity. A model that isn't in the collection yet is created right there (see "03a review changes").

### 3. Painting screen (one kit in a project): THE KEY SCREEN
This is the screen open on the desk while painting. Its UX makes or breaks the app. Principles:
- **One hand, dirty fingers:** large tap targets, minimal typing, the important actions always reachable with the thumb.
- **Reading comes first:** the most frequent question is "what do I use on the armour?", so recipes must be readable at a glance, in large text.
- **Keep the screen awake** while this screen is open (Wake Lock API), so the phone doesn't lock mid-painting.

```
┌─────────────────────────────────┐
│ ← Outrider · White Scars    [⋯] │
│ Scheme: White Scars Outrider v2 │
│ Miniatures: (1✓)(2✓)(3●)(4○)…   │ ← tap to select, bulk status
├─────────────────────────────────┤
│ ▸ Rider                  [📷 2] │
│   ▾ Armour   ■■■ White Scars wh │ ← tap: expands recipe steps
│       1. Base   Corax White     │
│       2. Wash   Apothecary Wh.  │
│       3. Layer  White Scar      │
│   ▸ Leather  ■■ Brown leather   │
│ ▸ Bike                   [📷 0] │
│ ▸ Base                          │
├─────────────────────────────────┤
│  [📷 Photo] [✎ Note] [◐ Status] │ ← quick-action bar, always visible
└─────────────────────────────────┘
```
- **Parts tree** from the scheme. Each part shows its recipe name and color swatches; tapping expands the steps. Swatches appear only for paints that have an optional `hex` (module 02, decision 6); otherwise the paint name is shown alone.
- **Quick-action bar** (always at the bottom): Photo, Note (quick capture), Status. "Edit scheme" is in the ⋯ menu, because it isn't needed every minute.
- **Miniature strip:** the individual miniatures with their status; tap to select one or several, then change status in bulk.

Open questions for these screens: see "Open questions" (screens).

### 4. Scheme editor (decided 2026-11-10)
- **Terminology in the UI:** a *scheme* is the plan for a whole kit (parts tree); a *recipe* is the colors for one area ("Pink helmet", "Pink Horrors flesh"). Parts point to recipes.
- **Building the tree:** add, rename, nest and reorder parts. A new scheme can start empty or as a copy (new version in the same family) of an existing scheme.
- **Assigning colors to a part:** pick an existing recipe, or create one on the spot.
- **Adding paints to a recipe step:** search Paint Vault, showing owned and not-owned paints alike (owned ones marked). When saving, if any paints used are not owned: "3 paints you don't own. Add them to your wishlist?" (one confirmation for all of them).
- **Mixes:** select 2 or more paints, enter the amounts (drops, parts or percent), save. Conversion rules as in "Mixes" above.
- **Duplicate detection:** when a new recipe has the same steps (same paints in the same order) as an existing one, or a very similar name, suggest: "This looks like 'Pink Horrors flesh' (used in 3 places). Use that one, create a new version of it, or keep this as a new recipe?" The same check applies when adding a scheme to a kit that already has schemes.

**Inherited tags (decided 2026-11-10):** search must work on everything above a recipe or part, so tags are **inherited down the chain**: project tags → kit/model (games, faction, subfaction, model tags) → scheme → parent parts → part → recipe. A recipe used in several places inherits the union of all of them. Projects, parts, schemes and recipes can all have manual tags too. As decided above, inherited tags are computed, never copied (a cached index for search speed is allowed).

**Scheme/recipe search:** filter by any tag (own or inherited), paint used, faction, game, project, and version family. "Show me everywhere I used this" works for recipes and schemes.

### 5. Recipe editor
Covered by the scheme editor above (create/edit from a part). A standalone recipe library screen (browse, search, version families) uses the same editor.

### 6. Quick notes ("sticky notes") (decided 2026-11-10)
Real painting is trial and error: base ("meh"), shade ("meh"), highlight, and only then does it click. The moment it clicks is when it must be written down, in seconds, without stopping to build a recipe.
- **Notes** are free-text sticky notes: "AK Vermilion red, Agrax Earthshade, highlight with 1:1 Vermilion + white". Typing a paint name suggests matches from Paint Vault; tapping a suggestion inserts a linked paint token (plain text also works).
- **Attached to the context**, like photos: the project, the kit or the part on screen when the note is created.
- **On the painting screen,** the ✎ button in the quick-action bar opens a new note instantly. Existing open notes for that kit show as small sticky chips that open with one tap.
- **"Turn into recipe":** when the decision is made, one action creates a recipe from the note, pre-filled with the linked paints in order. I check it, adjust it, and save; it then goes through the normal duplicate detection. The note is kept, marked `converted` and linked to the recipe, as the story of how the recipe came about.
- **Notes inbox:** a list of all open notes across projects, to process later.
- Later (module 04): the assistant converts free text with unlinked paint names, and voice notes.

| Table | Key columns |
|---|---|
| `notes` | `body` (text with paint tokens), polymorphic `subject`, `status` (`open` / `converted` / `archived`), `recipe_id` (nullable, set on conversion), `discarded_at` |
| `note_paints` | `note_id`, `paint_id`, `position` (the linked paint tokens, for conversion) |

## Out of scope
- AI help with schemes ("suggest a recipe for…"): module 04 or later.
- Lore and official colour schemes: module 99 (knowledge vault).

## Decisions on screens (2026-11-10)
- **Squads vs individual miniatures, chosen in the "new project / add models" wizard:**
  - *As a squad:* one kit card (Intercessors ×10). All miniatures share the kit's scheme. Each miniature can be **renamed** ("Sergeant", "Plasma gunner") and can **use a different scheme** (for example a sergeant variant with an extra power-sword part, created as a new version in the same scheme family).
  - *As individual models:* one kit card per miniature (Kill Team, where every miniature is different).
- **Project status is manual:** `planned`, `started`, `done`. No automation; marking a project done is the user's moment. Miniature statuses (`in_box` … `done`) stay individual and are also set by hand.
- **Project cover photo:** chosen by the user. The suggested default is the Model photo (from the collection library) of one of its kits, for example the Land Speeder photo uploaded when creating the model.
- **Photos v1 (keep it simple):** a photo is attached to whatever you are looking at when you take it: on the project screen → the project; on the painting screen → the kit; on a part → that part. No picker. Richer photo handling is module 99.
- **Miniature strip:** always shown, including for single-miniature kits. Same screen for every kit, no special cases in the frontend.
- **Not needed now:** a clickable mockup. Build, use, then adjust.

## Open questions (screens)
- [ ] Can a miniature be moved out of a squad card into its own card later (or the reverse)? Default if undecided: not in v1.

## Settled before building (2026-11-12)
- [x] **v1 scope and build order.** Agreed: everything in this doc is v1, built in two phases, 03a first; the user reviews 03a and proposes changes before 03b. "Done when" defers to "whatever the deep-dive puts in v1", and quick notes are "implementation later" in one place but fully specified elsewhere. Proposal: everything in this doc is v1, built in two passes. 03a: projects, kits, miniatures and status history, schemes with the parts tree and pins, recipes with steps and mixes, missing paints → wishlist, the painting screen. 03b: versioning (locking, adoption, family views), duplicate detection, inherited-tag search, quick notes and the inbox. Versioning columns exist from 03a.
- [x] **Pins on the whole model.** Agreed: every scheme gets an automatic root part (the kit itself). Pins sit on a part's photo and point to child parts, so top-level parts (Rider, Bike, Base) have no photo to be pinned on. Proposal: every scheme gets an automatic root part (the kit itself) whose photo holds the top-level pins.

## Done when
- [x] (PLAN.md Phase 4) I can upload a photo, drop numbered pins, attach a recipe to each, and push the missing paints to my shopping list.
- [ ] Plus whatever project features the deep-dive puts in v1.
- [x] Vitest for the pin editor.

## Implementation notes

### Phase 03a (built 2026-11-12)

**Small calls made while building** (the spec left them open)
- Miniatures are created from a kit's quantity; "Add miniatures" (⋯ menu) adds one at a time. A miniature can be removed only while `in_box`, and a kit leaves a project only while all its miniatures are `in_box`; the last miniature removed takes its kit with it.
- New schemes start empty except for the automatic root part named after the kit (settled). Starting a scheme as a copy is versioning: phase 03b.
- The painting screen's quick-action bar has Photo and Status; "✎ Note" comes with quick notes in 03b.
- The Workbench tab has a Projects | Recipes switch (the recipe library). The projects filter (Active/Planned/Done/All) is remembered per device; Active = `started`.
- "Most recently worked on" is `painting_projects.last_activity_at`, touched by miniature status changes, new kits/miniatures and photos on the project, its kits or miniatures.
- Scheme parts are hard-deleted with their children and pins (the data model has no `discarded_at` for parts; they are structure, not records I own).

**Backend**
- Every table of the consolidated data model, including the versioning columns (`family_id` = own id for every first version, `version_number` 1; no locking yet). `Painting::` namespace; `Painting::MINIATURE_STATUSES` is shared with photo stages.
- Rules as model validations: one root part per scheme, a part's parent in the same scheme and never itself or a descendant (`cycle`), pins only on a photo of the pinned part's parent (`not_on_parent`) with 0–1 coordinates, kit/miniature schemes made for the same model (`wrong_model`), recipes and schemes can't be removed while used (`in_use`).
- API: `painting_projects` (+ `POST /:id/items` with `mode: squad|individual`, `from_product_id` on create), `project_items/:id` (the painting view: kit, project, scheme tree with recipes/photos/pins, miniatures, photos, other schemes for the model), `POST /project_items/:id/miniatures`, `project_miniatures` (+ `POST /status` bulk with history), `schemes` (+ `missing_paints`), `scheme_parts`, `part_pins` (create = place or move), `recipes` (steps replaced as a whole; `?q=` matches recipe or paint names; `missing_paints`), `POST /paint_stock/wishlist { paint_ids }`. Photos accept `Project`, `ProjectItem`, `SchemePart`, `Miniature` subjects.
- Demo seed: "Brass Legion starter" (started; Pikemen ×10 with a scheme of 3 parts and recipes, one a mix; a Marshal without scheme; some miniatures primed/done).
- 242 backend specs, 100% line coverage.

**Frontend**
- Projects list (cover, miniatures, progress bar, status), project view (progress, discreet "Started …" / "Painted in N days", kit cards with status summaries, "Add models" as a squad or one card each, photos with "use as cover"), project form (start from a box).
- Painting screen: scheme picker or "Create scheme", missing-paints banner with "Add to wishlist", miniature strip (tap to select, Select all, Edit for one: rename, own scheme, history, remove), parts tree in large text (tap to expand recipe steps; mixes shown in their unit with Drops/Parts/% conversion and "3 : 7 exactly, or about 1 : 2"), photos with numbered pins (tap a pin to open its part), fixed Photo/Status bar, screen kept awake (Wake Lock).
- Scheme editor: indented parts tree; per part: rename, recipe (pick or "new recipe for this part", which comes back assigned), add part inside, move up/down, move into another part, delete, photos, and the pin editor (choose a child part, tap the photo; drag to move; remove).
- Recipe editor: steps with description, paints from Paint Vault (owned ×N / not owned), amounts and mix unit when a step has 2+ paints, reorder/remove steps; on save, not-owned paints are offered for the wishlist in one confirmation.
- `PinEditor` is self-contained with normalized coordinates (Vitest covers placing, dragging, read-only selecting). 191 Vitest tests; Playwright "photo → numbered pins → a recipe on each part → missing paints to the wishlist" on desktop and phone.

**For the user's review (noticed while testing, not changed)**
- ~~A toast can briefly cover the Photo/Status bar on the painting screen.~~ Fixed 2026-11-15: toasts are at the top.
- The missing-paints banner keeps counting paints that are already on the wishlist (still not owned); "Add to wishlist" then says they're already there. It could say "on your wishlist" instead.
- Not in the UI yet although the API supports them: photos on individual miniatures, notes on parts, tags on schemes/parts, reordering kits in a project.

**Fixed along the way**
- Playwright's Vite now starts with `--force`, so libraries first used by new screens don't trigger a reload mid-test (the same one-time reload can happen once in development after new screens are added).
- "1 drops" / "Added 1 paints" pluralized; "Remove pin" only shows when the part has a pin.

### 03a review changes (agreed 2026-11-14)
**No setup wall before painting.** Having to build game › faction › subfaction › box in Collection before painting three models discourages using the app. Two steps, agreed with the user:
1. **Now (03a):** create what's missing from the Workbench itself.
   - **Add models:** when the search has no exact match, the list offers **New model "…"**. Picking it adds the model to the collection as a stub (name only) when the kit is added; nothing is created if the dialog is cancelled. An optional **"Add details"** shows the game › faction › subfaction pickers with inline "add new" (the Collection's `HierarchyFields`), so it can be classified right away or later.
   - **New project, "Start from a box":** a **New box…** link opens the Collection's box form (whose model search already creates stubs) and, after saving, comes back to the new project with the box selected and the typed name kept. Only the fixed route `project-new` is accepted as a return target.
   - No backend changes: `POST /catalog_items` with just a name already creates a stub, and stubs become "reviewed" by themselves once complete.
2. **Next (module 04, Assistant):** the conversational "I want to add an Eldar dragon rider from my Kill Team box" flow, which asks for what's missing and shows one confirmation card (game, faction, box, models). It's the "I just bought a box" wizard already planned there, and the Assistant's pending queue helps complete the stubs created in step 1. A separate non-AI wizard isn't needed: step 1 plus the Assistant cover it, and step 1 keeps working when the AI is unavailable.

**Built (2026-11-14):**
- Add models: the search list ends with **New model "…"** when nothing matches exactly; picking it shows "It will be added to your collection as a new model…" and an optional **Add game, faction…** (`HierarchyFields` with inline "add new"). The stub is created when the kit is added, and only once even if adding the kit is retried.
- New project: **New box…** under "Start from a box" → the box form → back to the new project with the name kept and the box selected. The box form accepts only `return=project-new`.
- Fixed while building: `HierarchyFields`' inline "add new" form is nested inside other forms, and its submit bubbled up, so creating a game/faction/subfaction inline also submitted the Collection's **model form** (saving the model early). Now stopped, with a test that fails without the fix.
- Fixed while building: the "New model …" option was announced by screen readers as just the name (PrimeVue uses the option label as its accessible name); the label now says "New model …" (Add models and the Collection's box form). The Paints import button's accessible name was the raw key `paints.import`; now "Import paints".
- Tests: Vitest for the dialog (existing model, new stub, with details, failure and retry, reset), the "New box…" round trip (incl. an unknown box id and a foreign return target), the nested-form fix. Playwright: a new model with a game created inline, added to a project (desktop and phone).

**Project screen layout (agreed and built 2026-11-15):**
- The status is a button on the project screen (Planned / Active / Done menu, current one ticked); no need to open the edit form. Dates are still recorded by the existing rule (started/finished on first change).
- Kits are a list instead of a grid of big squares: per kit, its photo, name, "×10 · 3 in the box, 5 primed, 2 done" and scheme name (opens the kit), and underneath its miniatures as the same cards as the painting screen. A card opens the kit's painting screen with that miniature already selected (`?miniature=ID`). The cards show the miniature's own photo when it has one (no UI to add one yet), otherwise the status icon.
- "Add models" is a small button in the Kits header instead of a full card.
- API: `GET /painting_projects/:id` items now include `miniatures: [{ id, name, status, thumbnail_url }]`.
- Next, after the user adds real photos of models and boxes: look at the screen again (ideas on the table: two columns on desktop, a cover header, recent activity).

**Project cover picker (agreed and built 2026-11-15):**
- The project screen shows the cover at the top left with "Change cover". The dialog suggests photos grouped as This project / Kits / Miniatures (added with 03b-1) / Models / Boxes (each photo once, first place found), marks the current one, offers "Add photo" (uploads to the project and makes it the cover) and "Automatic (a model's photo)" to clear the choice.
- Boxes are found through the project's models (any kept box containing one of them), since a project keeps no link to the box it started from.
- API: `GET /painting_projects/:id/cover_options` → `[{ source, source_name, photo }]` (`Painting::CoverOptions`); `cover_photo_id` may be any photo of the account, or `null` for automatic.

### Phase 03b split (agreed 2026-11-15)
- **03b-1, now: Notes & photos** (below, status `ready`).
- **03b-2, later, after real use:** versioning (locking, new versions, adoption, family views, "paint another like this"), duplicate detection, inherited-tag search. Designed better once real schemes and recipes exist.

### Phase 03b-1: Notes & photos (agreed 2026-11-15, ready)
**Why:** record the decisions made on a miniature at every stage, in seconds: build choices ("head 45, plasma pistol and power fist", "bolter from the Terminator box, sprue #42"), painting trials ("Agrax on the top, Nuln Oil on the bottom"), with photos when words aren't enough (before/after a wash, the bit that was used). Optional, never required. Later the assistant answers "where was this bolter from?" from these notes (module 04).

**A note** = optional text + any number of photos + an optional stage, attached to one record. Text or at least one photo is required.
- **Attached to** (now): a project, a kit, a miniature or a scheme part. More record types later (paints, boxes, models, recipes) without changing the notes table.
- **Stage** (optional): one of the miniature stages (in the box, assembled, primed, WIP, done), so a miniature's notes read as a timeline. Pre-filled with the miniature's current status for notes on a miniature; changeable; empty for others unless picked.
- **Photos in a note** are linked to the note and also to the note's record (when it can have photos), so they appear in that record's photos and in the cover picker too. Captions stay as short photo labels.
- **Paint links** as already planned: typing a paint name suggests Paint Vault matches; a picked one becomes a linked paint (plain text also works).
- **Status:** open / converted / archived. "Turn into recipe" (painting notes) opens the recipe editor pre-filled with the note's linked paints in order; saving it marks the note `converted` and links the recipe. "Archive" hides a note from the open list without deleting it.

**Photos on a single miniature:** on the painting screen, with exactly one miniature selected, the Photo button adds the photo to that miniature (stage = its status); otherwise to the kit, as today. The miniature cards then show its photo.

**Screens**
1. **Note editor** (dialog): text with paint suggestions, stage, photos (add from camera/files, remove), Save. Opens from every place below.
2. **Painting screen:** the ✎ Note button in the bottom bar (next to Photo and Status). With one miniature selected the note goes to it, otherwise to the kit. The kit's open notes show as small chips that open with one tap.
3. **Miniature panel** (Edit for one miniature): its notes and photos as a timeline grouped by stage, newest first, and "Add note".
4. **Project screen:** a Notes section with every note in the project (project, kits, miniatures), each labelled with where it belongs ("Sergeant · Intercessors") and its stage, newest first.
5. **Workbench → Notes** (a third switch next to Projects | Recipes): every note, with a **search box** (text, fuzzy) and filters Open / All; each note shows its place and opens it. This is the planned "notes inbox".
6. Scheme editor: notes on the selected part (same list + "Add note").

**Data (decided with the user 2026-11-15)**
| Table | Key columns | Notes |
|---|---|---|
| `notes` | `account_id`, `subject_type` + `subject_id` (generic link, indexed together), `painting_project_id` (FK, nullable, filled automatically from the subject), `stage` (nullable), `body` (text), `status` (`open`/`converted`/`archived`), `recipe_id` (FK, nullable), `search` (tsvector generated from `body`, GIN index), `discarded_at`, timestamps | Replaces the earlier `notes` row above. Trigram index on `body` for typos. pgvector embedding comes with module 05. |
| `note_paints` | `note_id` (FK), `paint_id` (FK), `position` | Linked paints |
| note photos | existing `photo_links` with the note as subject (and also the note's record) | No new table |
- **Why a generic link plus a copied project id:** new record types can get notes without a migration on `notes` (as photos already work), and "all notes in this project" stays one indexed query. Allowed subject types live in code; validations (same account, subject exists, allowed type, text or photo) live in Rails and the frontend, not in Postgres. Hard-deleted subjects remove their notes (`dependent: :destroy`). Revisit if it falls short.
- Search uses the `simple` text configuration (English and Spanish notes mixed), ranked; trigram similarity as fallback for typos.

**API**
- `GET /notes?q=&project_id=&subject_type=&subject_id=&stage=&status=` (paginated, newest first; each note with its place: project, kit, miniature/part names and ids, stage, paints, photos).
- `POST /notes`, `PATCH /notes/:id`, `DELETE /notes/:id` (soft delete).
- `POST /photos` accepts `subject_type: "Note"` (the photo is also linked to the note's record) and `"Miniature"` from the painting screen.
- "Turn into recipe": the recipe is created by the existing recipe API; then `PATCH /notes/:id { status: "converted", recipe_id }`.

**Done when**
- [ ] On the painting screen I select the Sergeant, take a photo and write "head 45, plasma pistol and power fist" with stage "assembled"; it shows on his card, in his panel, on the project's Notes, and in Workbench → Notes.
- [ ] A note with two photos (before/after a wash) and text shows both photos and appears in the cover picker.
- [ ] Searching "bolter" (and "boltr") in Workbench → Notes finds the note and opens its miniature.
- [ ] A painting note with two linked paints turns into a recipe with those paints, and is marked converted.
- [ ] Request specs, 100% backend coverage; Vitest for the editor, lists and search; Playwright for the first bullet.

**Out of scope (later):** linking a note to several records (e.g. also to the box a bit came from), voice notes and AI conversion (module 04), the assistant's `search_notes` tool (module 04), the photo viewer (99-later).

**03b-1 built (2026-11-15):**
- Backend: `notes` + `note_paints` (migration `CreateNotes`), `Painting::Note` (subjects mapped `project`/`kit`/`miniature`/`scheme_part` → classes in `SUBJECTS`; `painting_project_id` copied before save; `search` scope = `websearch_to_tsquery('simple')` or `word_similarity` (`<%`) for typos, ranked by the better of the two, newest first on ties), `Notable` concern (association named `sticky_notes`, because projects and scheme parts already have a `notes` text column; `all_sticky_notes` removes every note on a real delete). `GET/POST/PATCH/DELETE /notes`; filters `project_id`, `kit_id` (the kit and its miniatures), `subject_type`+`subject_id`, `stage`, `status`, `q`. Serializer with `place` (project, kit, miniature, scheme part) preloaded per subject type. Demo seed: a build note on the Sergeant and a painting note (2 paints) on the Pikemen.
- **Deviation:** photos are uploaded to the note's record first (`POST /photos` with the record as subject, and the stage), then listed in the note's `photo_ids`; the note links them too. So `/photos` doesn't need `"Note"` as a subject, and a note photo is always also its record's photo.
- **Deviation:** paints are linked with a "Paints used" picker (chips) under the text, not as inline tokens inside the text. Simpler to use and to build; inline tokens can come later (or from the assistant).
- Frontend: `NoteEditor` (text, stage, paints, photos; archive/reopen, delete, "Turn into recipe"), `NoteList` (cards with stage, status, place link, text, paints, photos). Painting screen: ✎ Note in the bottom bar (selected miniature or kit), the kit's open notes as chips, Photo goes to the one selected miniature with its stage. Miniature panel: timeline by stage (in the box → done, then "no stage"), photos not already in a note shown in their stage. Project screen: Notes section (newest 25, "See all"). Workbench → Notes: search (typos forgiven), Open/All, a project filter from "See all". Scheme editor: notes on the open part; `?part=` opens a part. Recipe editor: `?note=` pre-fills one step per paint and the note text; saving marks the note converted.
- Fixed while building: the miniature panel's scheme dropdown was blank when the miniature uses its kit's scheme ("Same as the kit" now shows).
- Tests: 11 request specs (100% backend coverage), Vitest for editor, list, painting screen, panel timeline, project notes, Notes tab, scheme part notes, recipe from a note; Playwright: photo + build note on the Sergeant → chips, panel, project Notes, misspelt search, back to the Sergeant (desktop and phone).
- [x] Done when: all five bullets. For bullet 2 the cover picker gained a "Miniatures" group (photos of the project's miniatures, note photos included).

### 03b-1 review changes (agreed 2026-11-15)
- **Miniature page** at `/workbench/kits/:kit/miniatures/:id`: a stage button (one miniature) with its history, rename, own scheme, remove (only while in the box), and only this miniature's notes and photos as a timeline by stage, with "Photo/Note". It replaces the small miniature panel. Example that motivated it: a 20-miniature Old World kit where the champion, musician and standard bearer each get their own detail photos.
- **Breadcrumbs** on the kit and miniature screens: `Exodite box › Eldar dragon riders › Dragon rider #1`, every level a link except the current one. A miniature still called "#1" shows as "Eldar dragon riders #1".
- **Cards open the miniature** (project and kit screens). On the kit screen a **Select** button switches the cards to selection mode for bulk actions (status); "shared note" for several miniatures is parked (99-later).
- **One "Photo/Note" button** replaces Photo and Note in the kit's bottom bar; the editor starts with "Add photo". A photo-only note is fine. On the kit screen it writes on the kit (or on the one selected miniature in selection mode).
- **Stage defaults:** miniature → its status; kit → the earliest status among its miniatures; project → the earliest among all its miniatures. Always changeable.
- **Kit note chips** show the kit's own open notes only (miniature notes live on their page).
- Later: rethink what the project and kit screens show (maybe merge them); for now only breadcrumbs.

**Built (2026-11-15):** `MiniatureView` (route `miniature`, `/workbench/kits/:kitId/miniatures/:id`; `GET /project_miniatures/:id` now also returns `kit`, `project` and `available_schemes`), `MiniatureTimeline` (shared timeline), `PageHeader` `crumbs`, select mode on the kit screen (`MiniatureStrip` as links or as a selection), "Photo/Note" in the kit's bar (the Photo button and the miniature panel `MiniatureDialog` are gone), the note editor shows Photos first, stage defaults through `utils/stages.earliestStage`, kit chips filtered to the kit's own notes, note links to miniatures open their page. The old `?miniature=` preselection on the kit screen is gone (cards open the page instead).

**Second round (2026-11-15):** notes are tiles in a grid (one column on phones, ~15rem tiles on desktop), led by their first photo with "+N" for more, long text shortened (the editor shows it all). The miniature page has no "Remove" button anymore (the user has another idea for that spot); removing is done from the kit's selection. In selection mode the kit's bottom bar becomes Photo/Note (exactly one selected), Stage (n) and Remove (only miniatures still in the box, never all of them; hints explain why when disabled). "Status" reads "Stage" on the kit screen too.

**Third round (2026-11-15):** kits can have their own name (`project_items.name`, nullable; `display_name` falls back to the model's name, and the collection model isn't renamed). The kit's ⋯ menu starts with "Edit kit" (name, with the model's name as placeholder). The project screen's pencil and trash moved into a ⋯ menu (Edit project, Delete project), like the kit. API: `project_items` return `name` (shown) and `own_name`; `PATCH /project_items/:id { name }`.

**Fourth round (2026-11-15):** the miniature page's name/scheme form moved into "Edit miniature" in a ⋯ menu (a dialog, like "Edit kit"), so the page is stage, Photo/Note and the timeline. Toasts moved to the top of the screen (they covered the painting screen's bottom bar). The user reviewed the project, kit and miniature screens and is happy with them: "each shows info of a different group on the same thing". No further changes requested for 03a/03b-1.

### Phase 03c: Armies (agreed 2026-11-16, ready)
**Why:** a coherent collection across factions needs a shared idea that isn't tied to a faction. The user's case: "Black Iyanden": black and yellow as the thread; Craftworld in those main colours, characters with yellow touches on banners, Harlequins with one leg in yellow/black diamonds, Exodite dinosaurs black and yellow with cream armour. One Aeldari painted differently simply isn't in that army. It also covers "projects inside projects" (99-later).

**An army** (inside Workbench, not a new module: PLAN principle 8 is a guideline):
- **Name** ("Black Iyanden"), **concept** (free text: the idea), **palette** (ordered entries: a Paint Vault paint *or* a free colour name like "cream" to swap for a paint later, each with an optional role: "main", "accent", "armour (Exodites)").
- **Projects** join an army (at most one army per project; optional). Kits and miniatures belong through their project. Progress across the army (done / total miniatures).
- **Notes and photos** like any record (inspiration pictures, test pieces). The Assistant (04) will save ideas as a new army or a note on one.

**Screens**
1. **Workbench → Armies** (a switch next to Projects, Recipes, Notes): cover, name, projects count, progress.
2. **Army page:** ⋯ (Edit army, Delete army); concept; palette chips (swatch, name, role); progress; its projects (open them) and "Add project" (an existing project without army, or a new one already in the army); Photo/Note and the notes; photos.
3. **Army form:** name, concept, palette editor (paint picker or free text, role, reorder, remove).
4. **Project form:** "Army" picker (optional). Breadcrumbs gain the army: `Black Iyanden › Exodite box › Eldar dragon riders › #1`.
- Deleting an army (soft) leaves its projects standalone.

**Data:** `armies` (`name`, `concept`, `discarded_at`), `army_palette_entries` (`army_id`, `paint_id` nullable, `label` nullable, `role`, `position`; a paint or a label is required), `painting_projects.army_id` (nullable). Notes and photos accept armies as subjects.

**Done when**
- [ ] I create "Black Iyanden" with its concept and a palette of two paints and "cream", add the Exodite project to it, and see the army's progress, palette and projects; the project shows the army in its breadcrumbs.
- [ ] A note with a photo on the army shows on the army page and in Workbench → Notes.
- [x] Request specs (100% coverage), Vitest, Playwright for the first bullet. (All three bullets done.)

**Built (2026-11-16):** `armies` + `army_palette_entries` + `painting_projects.army_id` (migration `CreateArmies`); `Painting::Army` (palette replaced as a whole through `palette=`; `discard` leaves projects standalone), `Painting::ArmyPaletteEntry` (a paint or a label, with a role). `GET/POST/PATCH/DELETE /armies` with progress across projects and a cover (its first photo, else a project's cover). Projects, kits (`army` in the painting view), miniatures and notes (`place.army`) say which army they're in; notes and photos accept armies. Frontend: Workbench switch Projects | Armies | Recipes | Notes, `ArmiesTab`, `ArmyView` (concept, `PaletteChips`, progress, its projects through a shared `ProjectRow`, "Add project" (a project without army, or "New project" pre-set to the army), Photo/Note and notes, ⋯ Edit/Delete), `ArmyFormView` (palette editor: paint picker or colour name, role, reorder, remove), the project form's "Army" picker, breadcrumbs starting at the army on project, kit and miniature screens. Demo seed: the "Brass Legion" army around the demo project. Fixed while building: a project started from an army is in it from the first moment (a quick Save no longer misses it while the army list loads).

### Phase 03b-2
Not started: versioning (locking, new versions, adoption, family views, "paint another like this"), duplicate detection, inherited-tag search, quick notes and the notes inbox.
