# 02 · Paint Vault

**Status:** building (all checks pass except importing your real PaintVault CSV files, waiting for them; see Implementation notes)
**Depends on:** 00

## Purpose
Know which paints I own and what I need to buy, so I never buy duplicates. It has to work on my phone in a store with poor signal. Replaces the earlier Paint Vault iOS app (the UI keeps the name; the code is namespaced `Painting::`).

## Findings from the iOS app (`~/projects/PrintVault`, read 2026-11-11)
The earlier SwiftUI/SwiftData app this module replaces (the folder is named `PrintVault`, the app is "PaintVault").
- **Paint:** `brand` (fixed enum: Vallejo, Citadel, AK Interactive, Scale75, Other), `range` (text), `type` (fixed enum: base, layer, shade, contrast, technical, metallic, ink, primer, varnish, airbrush, light, other), `manufacturerCode`, `name`, `barcode` (optional). **Identity = brand + range + code** (the code is upper-cased). No hex color.
- **Inventory item:** `paint`, `status` (`owned` / `wishlist`), `quantity`, `notes`. Adding a paint that is already there increments its quantity.
- **Home = search first:** search by name or manufacturer code, and every result shows at a glance whether it's owned (✓) or wishlisted (♥). Swipe right adds to the collection, swipe left adds to the wishlist. **This search-first screen is the anti-duplicate feature.**
- **Wishlist:** swipe "Bought it" removes the paint from the wishlist and adds it to owned (+1). There is no separate `bought` state.
- **CSV import:** columns `brand, range, type, manufacturerCode, name, barcode, collectionQuantity` (header names case-insensitive; `,` or `;` delimiter detected; UTF-8 BOM stripped). Every row upserts the paint by brand + range + code. `collectionQuantity` > 0 sets the owned quantity to exactly that number; 0 or empty adds the paint to the catalog only. A sample CSV can be downloaded from the import screen.
- **Admin:** "reset inventory" and "reset everything" (hard deletes), plus diagnostic counts.
- Known gap: unknown brands or types fall back to "Other" (the sample's AK "Acrylic Color" type is lost that way).

## User stories
- At home, I search a paint by name or code and instantly see whether I own it (and how many) or have it on my wishlist.
- At the store, I pick up a paint, search it, and avoid buying a duplicate.
- ~~At the store with no signal, I open the wishlist and tick off what I buy.~~ Postponed (2026-11-11), see decision 7.
- At home, I add paints I saw in a tutorial to my wishlist.
- I import my existing PaintVault CSV files, or a whole brand catalog with quantity 0.
- A brand, range or type that doesn't exist yet is simply created, never lumped into "Other".

## Decisions (2026-11-11)
1. **Brands, ranges and paint types are user-managed tables**, created freely, from the import or from a form. A range belongs to a brand; types are a separate list (one per account, not per brand). No hard-coded brands or types, no "Other" bucket.
2. **Paint identity = brand + range + manufacturer code** (code stored upper-cased). When a paint has no code, the fallback identity is brand + range + name.
3. **States: `owned` and `wishlist` only.** PLAN.md's `bought` state is dropped. "Bought it" on a wishlist paint removes it from the wishlist and adds 1 to owned, as in the iOS app. A paint can be owned and wishlisted at the same time (for example a second bottle).
4. **Search-first Paints screen** (the anti-duplicate feature from the iOS app): search by name or code; every result shows owned (with quantity) and wishlisted badges; tap buttons add to owned or wishlist. **No swipe gestures.**
5. **Duplicate warning:** adding a paint to the wishlist when it is already owned shows "You already own 2".
6. **Color hex: optional, never fetched.** Exact color values aren't reliable (brand charts and photos both distort them), so `hex` is an optional field, typed by hand or included in the CSV, used only as an approximate visual hint. Where a paint has no hex, Workbench shows the paint name without a swatch. No automatic color sourcing.
7. **Postponed on 2026-11-11 (moved to module 99): offline wishlist.** The original idea, kept for later: **cache-on-visit:** the wishlist is stored on the phone only after it has been opened while online (no background downloading). With no signal, the cached list is shown, and "Bought it" taps are queued on the device and sent when the connection returns. A small indicator shows pending, unsynced changes.
8. **CSV import is compatible with the iOS app's files:** columns `brand, range, type, manufacturerCode, name, barcode, collectionQuantity`, plus an optional `hex`. Header names are case-insensitive; `,` or `;` delimiter detected; UTF-8 BOM stripped. Each row upserts the paint (by identity) and creates missing brands, ranges and types. `collectionQuantity` > 0 sets the owned quantity to exactly that number; 0 or empty adds the paint to the catalog only.
9. **Import happens in the app** (upload a file), with a result report: paints created, updated, owned quantities set, and per-row errors. A sample CSV can be downloaded. (This replaces PLAN.md's rake task.)
10. **No reset features** (the iOS app's were only for testing imports).
11. **Paints only in v1.** Brushes, glue, primers, tools and other supplies come later (module 99).

**2026-11-12**
12. **The range is optional.** A paint can have just a brand (shown as "Vallejo" instead of "Vallejo › Game Color"), so rows of old CSV files with an empty range are imported, not lost. Identity becomes brand + range-or-none + code (or name when there is no code).
13. **CSV parsing uses Ruby's `csv` gem** (approved; a bundled gem since Ruby 3.4).

## Data model
All tables have `account_id` and timestamps. Namespaced `Painting::` in code.

| Table | Key columns | Notes |
|---|---|---|
| `paint_brands` | `name`, `discarded_at` | Unique name per account |
| `paint_ranges` | `paint_brand_id`, `name`, `discarded_at` | Unique name per brand |
| `paint_types` | `name`, `discarded_at` | Unique name per account |
| `paints` | `paint_brand_id`, `paint_range_id` (nullable, decision 12), `paint_type_id` (nullable), `manufacturer_code` (nullable), `name`, `barcode` (nullable), `hex` (nullable), `discarded_at` | Unique identity, see decision 2 |
| `paint_stock` | `paint_id`, `state` (`owned`/`wishlist`), `quantity`, `notes` | Unique (`paint_id`, `state`). Removing a paint from the wishlist deletes its row; owned quantity can go to 0 |
| `paint_imports` | `filename`, `rows_total`, `paints_created`, `paints_updated`, `owned_set`, `row_errors` (jsonb), `created_at` | Import history and report (`errors` is reserved by Active Record) |

## API
REST under `/api/v1` for `paint_brands`, `paint_ranges`, `paint_types`, `paints`, `paint_stock`, plus:
- `GET /paints?q=&brand_id=&range_id=&type_id=&state=`: `q` matches name and manufacturer code; every result includes its owned quantity and wishlist flag.
- `POST /paint_stock/:id/bought`: wishlist → owned (+1), atomic.
- `POST /paint_imports` (multipart CSV upload) → the import report. `GET /paint_imports/sample.csv`.

## Screens
1. **Paints (search first):** search box on top; results show name, brand › range, type, code, owned quantity and wishlist badge, with buttons "+ Owned" and "♥ Wishlist". Filters: brand, range, type, state.
2. **Paint detail:** all fields, stock (owned quantity, wishlist), notes, edit. Later: "used in recipes" (from module 03).
3. **Wishlist ("store mode"):** grouped by brand › range, big tap targets, a large "Bought it" button per paint. Online only for now (decision 7).
4. **Add/edit paint:** brand, range and type pickers with inline "create new"; code, name, barcode, optional hex.
5. **Import:** file upload, sample download, and the result report.

## Business rules
- Paint identity is unique (decision 2); importing the same row twice updates, never duplicates.
- "Bought it" is atomic: the wishlist row goes, owned quantity goes up by 1.
- Adding to the wishlist a paint that is owned shows the duplicate warning (it is still allowed).
- A range must belong to the paint's brand.
- Brands, ranges and types still in use cannot be removed (soft delete only).

## Out of scope
- Recipes and "missing paints for a scheme": module 03.
- Offline wishlist (decision 7), supplies other than paints, paint equivalents across brands, barcode scanning, "running low" tracking, automatic color sourcing: module 99.
- Seeding real paint catalogs (the user imports their own files).

## Open questions
None. All resolved on 2026-11-11.

## Done when
- [ ] Importing an existing PaintVault CSV (`;`-delimited) creates the paints, the missing brands/ranges/types, and the owned quantities; the report shows the counts.
- [x] Searching by name or code shows owned/wishlist status for each result; adding an owned paint to the wishlist shows the duplicate warning.
- [x] Request specs for every endpoint (including cross-account attempts) and for import edge cases (delimiter, BOM, missing columns, duplicate rows).
- [x] Playwright: search a paint, add it to the wishlist, tap "Bought it", and see it owned.

## Implementation notes
Built on 2026-11-12.

**Backend**
- Models in `Painting::`: `Brand` (paint_brands), `PaintRange` (paint_ranges), `PaintType` (paint_types), `Paint`, `Stock` (paint_stock), `Import` (paint_imports). Ranges and types aren't called `Range`/`Type`: `Painting::Range` would hide Ruby's own `Range` inside the namespace.
- Identity (decisions 2 and 12): validation plus two partial unique indexes, `(brand, COALESCE(range, 0), code)` when there is a code, `(brand, COALESCE(range, 0), lower(name))` otherwise; discarded paints don't count. Codes are stored upper-cased; `hex` is normalized to `#RRGGBB` (a check constraint enforces the format); a range must belong to the paint's brand (`wrong_brand`).
- Stock: one row per paint and state. `POST /paint_stock { paint_id, state, quantity }`: owned adds bottles (1 by default); wishlist is idempotent and returns `meta.already_owned` for the duplicate warning. `PATCH` sets quantity (owned may go to 0) and notes. `DELETE` only for wishlist rows (owned → `owned_stock`). `POST /paint_stock/:id/bought` destroys the wishlist row and adds 1 owned in one transaction (`not_on_wishlist` otherwise).
- `GET /paints?q=&brand_id=&range_id=&type_id=&state=`: `q` matches name or code; every result has `owned { stock_id, quantity, notes }` and `wishlist { stock_id, notes }`. `state=owned` means quantity > 0.
- Brands, ranges and types: index/create/update/destroy; removal is a soft delete, refused (`in_use`) while paints (or ranges, for a brand) use them.
- Import (`Painting::CsvImport`): header names case-insensitive with spaces/underscores ignored (`manufacturerCode` = `manufacturer_code`); `,` or `;` picked from the header line; BOM stripped; Windows-1252 files converted to UTF-8; only `brand` and `name` columns are required. Each row runs in its own savepoint: a bad row is reported (`missing_brand`, `missing_name`, `invalid_quantity`, or `validation_failed` with field details) and skipped. Whole-file problems answer `invalid_csv` with `reason`: `missing_columns`, `malformed` (line), `empty`, `too_large` (5 MB), `not_a_file`. Matching rows count as "updated" whether or not anything changed. `collectionQuantity` > 0 sets owned exactly.
- `GET /paint_imports/sample.csv` serves invented paints in the iOS format (+ hex); the importer accepts it (tested).
- `csv` gem added (approved). Demo seed: 3 invented brands, 13 paints, owned and wishlisted (one both).
- 197 backend specs, 100% line coverage.

**Frontend**
- Paints tab enabled. Search first, with a Search | Wishlist switch kept in the URL (`?view=wishlist`). Each result: swatch (only when a hex exists), brand › range · type · code, owned count badge, wishlist heart, "+ Owned" and "♥ Wishlist" buttons. Adding an owned paint to the wishlist shows a warning toast "You already own N of …" (still added).
- Wishlist ("store mode"): every wishlisted paint, grouped by brand › range, big "Bought it" buttons, remove (×). Online only (decision 7).
- Paint detail: fields, approximate colour, bottles owned (number field, can be 0), wishlist toggle, edit, delete. Form: brand/range/type pickers with inline "add new", code, name, barcode, hex with a live preview. Import screen: column help, sample download, report with per-line errors. Brands, ranges & types management under More (add, rename, delete).
- 145 Vitest tests. Playwright: "search → wishlist → Bought it → owned → duplicate warning" and "import an iOS-format CSV and see the report".

**Found and fixed along the way**
- The Vue DevTools button floated over the middle tab of the bottom bar (now Paints), making it impossible to tap on a phone. It's now opt-in: `VITE_DEVTOOLS=1 bin/dev`.
- "Bought it" returned a stale wishlist flag in its response (database was right); `tag_names` failed depending on attribute order (fixed in module 01 code while seeding).

**Follow-ups**
- Import your real PaintVault CSV files (the user will share the folder). They will be imported into the separate e2e database only, never copied into the project; then tick the first "Done when" check.
