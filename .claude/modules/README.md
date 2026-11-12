# Reliquary modules

`../PLAN.md` is the master spec: principles, tech stack, cross-cutting rules.
This folder splits the app into **modules**. Each one is built, tested and reviewed on its own.

## Index

| # | Module | Doc | Status | Depends on |
|---|---|---|---|---|
| 00 | Foundation | [00-foundation.md](00-foundation.md) | **building** (CI pending first push) | — |
| 01 | Collection | [01-collection.md](01-collection.md) | **building** (phone photo check pending) | 00 |
| 02 | Paint Vault | [02-paint-vault.md](02-paint-vault.md) | **building** (real CSV check pending) | 00 |
| 03 | Workbench | [03-workbench.md](03-workbench.md) | **ready** (two points to discuss first, see the doc) | 01, 02 |
| 04 | Assistant | [04-assistant.md](04-assistant.md) | outline | 01 (02, 03 for some tools) |
| 05 | Discovery | [05-discovery.md](05-discovery.md) | outline | 01, 04 |
| 06 | Home | [06-home.md](06-home.md) | outline | grows with every module |
| 07 | Data & Settings | [07-data-settings.md](07-data-settings.md) | outline | 00 (parts needed early, see doc) |
| 99 | Later | [99-later.md](99-later.md) | parking lot | — |

New modules start from [_TEMPLATE.md](_TEMPLATE.md).

**Build order:** 00 → 01 → 02 → 03 → 04 → 05. Modules 06 and 07 grow alongside the others.
**One module at a time:** finish a module, then stop for the user's review before starting the next.
This swaps PLAN.md's original phases 3 and 4: Workbench now comes before the Assistant. Workbench needs no AI, and one of the Assistant's tools (`missing_paints`) needs Workbench's data.

## Status lifecycle

| Status | Meaning |
|---|---|
| `outline` | Scope and open questions only. **Not ready to build.** |
| `deep-dive` | Being specified in a planning session (data, API, screens, states). |
| `ready` | Spec agreed, open questions resolved. An implementation agent can take it. |
| `building` | Being implemented. |
| `done` | Committed, its "Done when" checks pass, implementation notes filled in. |

Only the planning session (with the user) moves a module from `outline` to `ready`.

## Rules for implementation agents

1. Read `../PLAN.md` first, then the module doc. The module doc wins on module detail. PLAN.md wins on principles (sections 2 and 12).
2. Build only modules marked `ready`. Do not build anything listed under "Out of scope".
3. Commit on `main` (no feature branches for now). Push only when the user says so.
4. If the spec is ambiguous, or conflicts with the code, stop and ask. Do not guess.
5. When finished, fill in the doc's "Implementation notes" section (what was built, deviations, follow-ups) and set the status to `done`.
6. Seeds, fixtures and examples use synthetic data only.
7. All user-facing text goes through i18n (`t()`), with keys added to **every** locale file. See 00-foundation, "Internationalization".
8. Use the shared UI library and theme tokens. Do not hard-code colors.
