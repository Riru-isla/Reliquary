# 02 · Paint Vault

**Status:** outline
**Depends on:** 00

## Purpose
Know which paints I own and what I need to buy, so I never buy duplicates. It has to work on my phone in a store with poor signal. Replaces the earlier Paint Vault iOS app (the UI keeps the name; the code is namespaced `Painting::`).

## User stories
- At the store, I open the shopping list with no signal and see what to buy.
- I pick up a paint and check whether I already own it.
- I tick paints off as I put them in the basket.
- At home, I add paints I saw in a tutorial to my wishlist.
- I import a brand's paint range from a CSV.

## Data model
From PLAN.md section 5, "Painting module": `paints` and `paint_stock`.

## API
REST for `paints` and `paint_stock`. List endpoints support search and filtering by brand, range and state.

## Screens (to deep-dive)
1. **Paints:** list with color swatches (`hex`), search, filters (brand, range, state). Stock state shown per paint.
2. **Paint detail:** stock state and quantity, notes, and later "used in recipes" (from module 03).
3. **Shopping list ("store mode"):** big tap targets for one-handed use, grouped by brand/range, tap to tick off, works offline.
4. **Duplicate warning:** shown when adding a paint I already own.
5. **Import:** the rake task is enough for now (CSV `brand,name,range,hex`, starting from a small synthetic sample file).

## Business rules
- Adding a paint I already own shows the duplicate warning.
- States: `owned`, `wishlist`, `bought`.

## Out of scope
- Recipes and "missing paints for a scheme": module 03.
- Choosing which real paint ranges to seed: PLAN.md open decision 3.

## Open questions
- [ ] **What does `bought` mean?** Proposal: `bought` = ticked off in the store during this trip. When I get home, a "put away" action turns all `bought` into `owned`. Or does `bought` simply mean `owned`?
- [ ] **Offline writes:** PLAN.md only caches the list for *reading*. Ticking items off in the store with no signal needs an offline write queue that syncs later. In scope or not? (I recommend yes; it's the main use case.)
- [ ] **Quantity and running low:** track "almost empty" so a paint goes back to the shopping list?
- [ ] **Equivalents across brands** (for example Citadel ↔ Vallejo)? Probably module 99.
- [ ] **Paints not in the catalog:** can I add one by hand on the spot (as a stub, like catalog items)?
- [ ] **Paint types** (base, layer, shade, contrast, technical, air): a column, or `attributes`?
- [ ] **Paints only, or all hobby supplies?** Brushes, glue, primer cans, basing materials and tools have no home yet. Should this module become "Supplies" with paints as its main part? (Raised while naming the tabs.)

## Done when
- [ ] (PLAN.md Phase 2) The PWA is installed on my phone. I can mark paints as wishlist/bought and see the list with no signal.
- [ ] The duplicate warning works.
- [ ] The CSV import rake task works with the sample file.
- [ ] Playwright: shopping list offline.

## Implementation notes
_To be filled in._
