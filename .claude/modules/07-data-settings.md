# 07 · Data & Settings

**Status:** outline. Parts are needed early (see below).
**Depends on:** 00

## Purpose
Configure the app and keep my data safe: collection types and statuses, AI provider settings, and export/backup so the collection survives if the Mac dies.

## Scope
- **Painting-status config:** the statuses used by Workbench projects (default `in_box, assembled, primed, wip, done`). Module 03 seeds the default; this module adds the editing UI.
- **Kinds list** (`character, infantry…`, module 01): editing UI.
- **AI settings:** model and provider selection, plus a connection test (used by module 04).
- **Export:** the whole account as JSON (or CSV per table) plus the photos, as a downloadable zip.
- **Backup:** a documented and scheduled `pg_dump` plus a copy of Active Storage files (a Solid Queue recurring job or a launchd job on the Mac).
- **Import:** restore from an export.
- **Account:** change password.

## When each part is needed
| Part | Needed by |
|---|---|
| Default kinds list (seeded, no UI) | 01 |
| Default painting statuses (seeded, no UI) | 03 |
| Backup script | as soon as there is real data (after 01) |
| AI settings | 04 |
| Status editing UI, export/import | any time after 01 |

## Open questions
- [ ] Where do backups go (an external disk, iCloud Drive folder, cloud storage)? Linked to PLAN.md open decision 1.
- [ ] Is editing statuses allowed when owned items already use a status (rename vs. remove)?
- [ ] What export format: JSON for restoring, CSV for spreadsheets, or both?

## Done when
- [ ] A backup can be restored into an empty database, and the app works with the result.
- [ ] Export downloads a zip containing all account data and photos.

## Implementation notes
_To be filled in._
