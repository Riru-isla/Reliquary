# 99 · Later (parking lot)

Ideas that are deliberately **not** scheduled. Move an idea into a numbered module only after a planning session.

## From PLAN.md
- **Knowledge vault:** document chunks with game/source tags, hybrid retrieval and citations. It stores canon facts with a source, never prohibitions. (PLAN.md Phase 6; which games come first is open decision 4.)
- **Store-catalog import** into a staging table with bulk review. Check the site's terms first; facts only, no images or copy.
- **LoRA fine-tune** for categorization, only if `suggestion_logs` show enough reviewed data and it beats example-prompting in the eval.
- **Non-goals for now:** 3D viewer / VR room, a web-scraping agent, rules/points/game-balance data.

## New ideas
- **Offline wishlist** (from module 02, postponed 2026-11-11; may be dropped): cache the wishlist on the phone when opened online, queue "Bought it" taps with no signal (idempotent replays via client ids), and sync when the connection returns. Needs HTTPS on the phone first (PLAN.md open decision 1).
- Paint equivalents across brands (from module 02).
- Hobby supplies beyond paints: brushes, glue, primers, basing materials, tools (from module 02).
- Paint barcode scanning, "running low" tracking, and color (hex) sourcing (from module 02).
- Cross-checks between projects, the collection, Paint Vault and the shopping list (for example "this project uses 10 Intercessors, you own 5"; "this scheme needs 3 paints you don't own") (from module 03).
- ~~Projects inside projects ("battlebox" within "2000 points army") (from module 03).~~ Became armies (03-workbench, "Phase 03c").
- Paint usage metrics: favourite / most-used paints, paints used per faction, unused owned paints (from module 03, computed from recipes).
- AI recipe suggestions from a reference photo (from module 03).
- Mixer color preview: a swatch blending the paints' hex colors, for reading mixes from online guides ("50/50 red and white"). Must be labelled approximate (from module 03).
- Box photo recognition for the wizard (from module 04).
- Photos on more record types (recipes, paints…; boxes got photos on 2026-11-15) and a gallery: timeline per miniature, before/after comparison, browsing all photos with filters.
- **Photo viewer (asked by the user 2026-11-15, "for later"):** clicking a photo should enlarge it inside the app (a lightbox: full size over the page, next/previous between the record's photos, close with Esc or a tap outside, swipe on phones) instead of opening the raw file in a new tab. Applies to every photo list: models, boxes, projects, kits, scheme parts, the cover picker.
- **Shared note for several miniatures** (from the 03b-1 review, 2026-11-15): one note written once for a selection ("these 5 use the alternative heads"), shown on each miniature's page.
- **Project and kit screens** (from the 03b-1 review): decide what each should show, or merge them.

## Beyond the painting journal (2026-11-15, not before a production-ready app)
Friends asked about using Reliquary for other collections (a forgotten board-game expansion; three Lego collectors). Kept as a direction, not a plan; principle 8 in PLAN.md keeps the door open.
- **Modules switched on or off per account** (a settings table; the navigation's tab list reads it).
- **Locations** as a shared core feature: nested places ("garage › third shelf › box labelled core boxes") for any record.
- **A board-game module**: games, expansions, where each one is stored.
- **Collection types beyond miniatures** (Lego sets with piece counts, stamps with price history…): today's Game › Faction › Subfaction and model kinds are miniature-shaped; a general version would need per-type classification and fields.
- **Inviting other users**: feedback, everything a production app needs.
- **Shared accounts** (2026-11-15): several logins on one account (a partner, a painting buddy, a club), each seeing and editing the same collection, paints and projects. The data model already separates accounts (whose data) from users (logins); what's missing is inviting a login to an account, and maybe "who did this" on notes and status changes.

