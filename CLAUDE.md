# Reliquary

Personal app for a miniature collection, paints and painting projects. Rails 8 API (`backend/`) + Vue 3 PWA (`frontend/`).

## Read before doing anything
1. `.claude/PLAN.md`: the master spec (principles, stack, domain model, working agreements).
2. `.claude/modules/README.md`: the module index, statuses and rules for implementation agents.
3. The doc of the module you are working on.

Only implement modules whose status is `ready`. If something is ambiguous or conflicts with the code, stop and ask.

## Key rules (details in PLAN.md)
- The AI proposes; plain code writes. Write tools only create proposals.
- Every table has `account_id`; every query goes through `Current.account`.
- Soft deletes, reversible migrations, synthetic seed/fixture data.
- No hard-coded UI text: every string goes through i18n, in every locale file. Dark theme is the default.
- Ask before adding a dependency not listed in PLAN.md.
- Commit on `main` (no feature branches for now). Never push without the user asking.
