# NN · Module name

**Status:** outline | deep-dive | ready | building | done
**Depends on:** …

## Purpose
One paragraph: what problem this solves for me.

## User stories
- As a painter at my desk, I want … so that …
- At the store, I want …

## Data model
Tables owned by this module (columns, constraints, indexes). Reference PLAN.md section 5 instead of repeating it where possible.

## API
Endpoints under `/api/v1`, with request/response shapes for anything non-trivial.

## Screens
For each screen:
- **Layout:** sketch (ASCII is fine), phone first, then desktop.
- **Actions:** what can be done from here.
- **States:** empty · loading · error · offline · lots of data.
- **Components:** library components used, and any new custom ones.
- **Text:** i18n key namespace for this screen (for example `collection.list.*`).

## Business rules
Invariants and validations, each one testable.

## Out of scope
Explicitly not part of this module (and where it lives instead, if anywhere).

## Open questions
- [ ] Question (owner: user / planning)

## Done when
- [ ] Concrete, checkable criterion
- [ ] Backend and frontend tests pass, lint clean

## Implementation notes
_Filled in by the implementation agent: what was built, deviations from the spec, follow-ups._
