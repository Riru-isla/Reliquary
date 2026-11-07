# 03 · Workbench

**Status:** outline. **Needs the biggest deep-dive**, because it goes beyond PLAN.md.
**Depends on:** 01 (owned and catalog items), 02 (paints)

## Purpose
My painting project manager. I start painting a miniature (or a squad), decide its colors with recipes pinned on a photo, see which paints I'm missing, and track my progress until it's done.

## What PLAN.md already defines
- `recipes` + `recipe_steps`: an ordered list of paints with a technique per step.
- `paint_schemes`: a scheme for a catalog item, with a photo.
- `scheme_regions`: numbered pins on the photo (normalized x/y), each with a label and an optional recipe.
- Missing paints for a scheme, with a one-click "add to shopping list".
- Pin editor: a self-contained component working on normalized coordinates.

## Moved here from Collection (decided 2026-11-07)
**The collection records what I own; projects record what state it's in.** Owned items have no painting status. Everything about painting progress lives here:
- **Statuses** (`built, primed, wip, done`, configurable): on the models *inside a project*. A project can mark all 5 Intercessors as primed, or only 2.
- **Equivalents of split/merge:** handled by how a project tracks its models (see the open questions).
- **Bulk status changes:** within a project.
- **Status history / audit:** every status change is recorded with its date, the old and new status, and the quantity. This feeds progress views and Home's recent activity.
- **"Unstarted" (the pile of shame)** is derived: owned quantity minus the quantity in projects. It is not a stored status.

## What's new (not in PLAN.md)
A **project** entity: "I'm painting *these* models with *this* scheme". These are candidate features, to be decided in the deep-dive:
- [ ] Start and finish dates
- [ ] Progress photos over time (a before/after gallery)
- [ ] Session log ("today: cloak base, 1.5 h")
- [ ] Progress per region ("cloak done, armour pending")
- [ ] Project status that drives the owned item's status (wip → done)
- [ ] Several projects active at once, with a "currently on the desk" view

## Open questions
- [ ] **Which of the features above are in v1?**
- [ ] **How a project holds models:** per model and quantity ("5 Intercessors") with a status per group, or one row per individual miniature? Per-group needs split/merge inside the project; per-miniature is simpler to reason about but more rows.
- [ ] **Projects vs owned quantity:** can a project include more models than I own (for example models I'm about to buy)? Block it, warn, or allow it?
- [ ] **Status list:** confirm the default (`built, primed, wip, done`) and that it is editable in module 07.
- [ ] **Are schemes reusable?** One "Space Wolves armour" scheme for many projects, or one scheme per project? (PLAN.md attaches a scheme to a catalog item.)
- [ ] **Are recipes shared?** A "grey armour" recipe used in several schemes, where editing it changes all of them?
- [ ] **Photos:** scheme reference photos vs. progress photos. Are they the same thing?
- [ ] **Techniques:** a fixed list (base, layer, wash, drybrush, glaze, edge highlight, contrast, airbrush…) or free text?
- [ ] **Paint not owned while building a recipe:** add it to the shopping list directly from the recipe editor?

## Screens (to deep-dive)
1. **Workbench home:** active projects ("on the desk"), progress, the next step.
2. **Project detail:** models, scheme, progress, photos, log.
3. **Scheme editor:** photo with draggable numbered pins; tap a pin to edit its label and recipe.
4. **Recipe editor:** ordered steps (drag to reorder), paint picker with swatches and owned/missing state.
5. **Missing paints panel:** a list with "add all to shopping list".

## Out of scope
- AI help with schemes ("suggest a recipe for…"): module 04 or later.
- Lore and official colour schemes: module 99 (knowledge vault).

## Done when
- [ ] (PLAN.md Phase 4) I can upload a photo, drop numbered pins, attach a recipe to each, and push the missing paints to my shopping list.
- [ ] Plus whatever project features the deep-dive puts in v1.
- [ ] Vitest for the pin editor.

## Implementation notes
_To be filled in._
