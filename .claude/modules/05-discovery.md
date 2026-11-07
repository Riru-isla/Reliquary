# 05 · Discovery

**Status:** outline
**Depends on:** 01, 04

## Purpose
Find things in my collection by meaning, not just by name, and get suggestions for what to paint next.

## Scope (from PLAN.md Phase 5)
- Embeddings for catalog items, computed by a background job on create/update (`neighbor` + pgvector).
- Hybrid search (keyword + trigram + vector similarity) behind the `search_collection` tool and a search box in the UI.
- "What should I paint next?" with filters: size, quick win, character, project status (statuses live in Workbench projects, not in the collection). Results only ever reference items that exist.

## Open questions
- [ ] Which embedding model (local via Ollama, or cloud)?
- [ ] Is "what should I paint next?" a chat-only feature, a widget on Home, or both?
- [ ] What does "quick win" mean concretely (few models, already primed, …)?
- [ ] Should search results also include paints, recipes and projects, or only collection items?

## Done when
- [ ] (PLAN.md Phase 5) "What do I own that would work as Salamanders?" returns only real items from my collection, and the search eval cases pass.

## Implementation notes
_To be filled in._
