# 04 · Assistant

**Status:** outline (PLAN.md section 7 is detailed; needs a UI deep-dive)
**Depends on:** 01. Some tools need 02 (`propose_shopping_list_change`) and 03 (`missing_paints`).

## Purpose
A conversational assistant that does data entry for me ("I just bought this box"), answers questions about my collection, and helps me finish incomplete records. **The AI proposes; plain code writes**: every change goes through a confirmation card.

## Scope (from PLAN.md section 7)
- `Ai::Assistant` on top of the `llm_kit` gem (already wired in, see Implementation notes). Model and provider come from `config/llm.yml` (Ollama locally, a cloud model can be swapped in).
- Tool framework: read tools run immediately; write tools only create an `ai_proposals` record.
- `ai_conversations` / `ai_messages`, so chats survive reloads.
- `POST /ai/chat` (SSE) and `POST /ai/confirmations/:id`.
- The "I just bought a box" wizard (section 7.3).
- Pending queue: the stub list, per-field suggestions with similar-item examples, a quick-review mode, `suggestion_logs`. (The navigation reminder already exists: the bell's yellow dot and its Models section, see 01-collection "attention bell"; the queue should be reachable from there.)
- Eval harness: `rake ai:eval` with about 20 synthetic cases, running against a mock provider in CI.

## Screens (to deep-dive)
1. **Chat:** streaming text, tool-activity indicators ("searching your collection…"), inline confirmation cards (approve / reject / edit?), conversation list.
2. **Confirmation card:** what will be created or changed, grouped (product, new stubs, matches), and ambiguous matches resolved inline ("same model?").
3. **Pending queue:** stubs with `missing_fields` chips, a "Suggest" button, and accept/edit/reject per field.
4. **Quick review:** one stub at a time with the suggestion preloaded, swipe or keys to go to the next.

## Changes since PLAN.md
- `propose_update_status(owned_item_id, …)` no longer fits: owned items have no status. It becomes a project-level tool (for example `propose_project_status_change`), to be defined after the Workbench deep-dive.
- The wizard and matching must use the `factions` and `games` tables (including faction `aliases`) instead of free-text attributes.

- (2026-11-14) The user wants the wizard to work from a plain sentence such as "I want to add an Eldar dragon rider from my Kill Team box": the assistant asks for what's missing (game, faction, subfaction, box) and proposes everything in one card. Stubs created quickly from the Workbench (03-workbench, "03a review changes") are the pending queue's main input.
- (2026-11-15) Planned read tool `search_notes(text, project?, miniature?)`: full-text/fuzzy (later semantic) search over Workbench notes, returning each match with its place (miniature, kit, project, stage), linked paints and photos, so answers can quote the note ("where was this bolter from?"). Data: 03-workbench, "Phase 03b-1".
- (2026-11-15) **Data ownership:** every tool runs scoped to `Current.account` from the session; the model never passes or chooses an account, and tool specs prove a tool can't read another account's records. Cross-account statistics ("most users use this") are out of scope, and would need explicit consent and a GDPR review (99-later).

## Decisions (2026-11-16)
- **Same assistant as Buckets** (`~/projects/buckets`): a floating button at the bottom right opens a chat panel with a model picker ("Auto" or a specific model), "New conversation", answers as safe Markdown (no links or images), "Answered by …".
- **AI layer: our own gem**, extracted from Buckets' `Llm` layer (provider-neutral messages, OpenAI-compatible adapter for Ollama/LM Studio/Gemini/…, optional Claude adapter, fallback order, `prefer:` for the picker, a logging hook, the tool loop). Not `ruby_llm`, and the `anthropic` gem only if a Claude provider is configured. Brief for the extraction session: `.claude/llm-gem-brief.md`. Replaces PLAN.md's `ruby_llm`.
- **Local models first** (Ollama on the Mac); the user has no paid Anthropic key. Same config format and `.env` variable names as Buckets, in Reliquary's own `backend/.env` (the user copies keys in).
- **Conversations saved on the server** (survive reloads, available on the phone, a list of past chats), unlike Buckets.
- **Write actions open the app's own forms filled in** (like Buckets' prefill), never save by themselves: first new army, new project, Photo/Note on any record, new recipe; schemes later.
- Order: the gem first (separate session), then this module's spec (tools, system prompt, tables, panel), then backend, then the panel.

## Open questions
- [ ] Which machine runs the local model, and which model size? (PLAN.md open decision 2.)
- [ ] Can a confirmation card be **edited** before approving, or only approved/rejected?
- [ ] Is the chat a full screen (tab) or a sheet you can open from any screen?
- [ ] Should the wizard also accept a **photo of the box** (vision model), or text only?
- [ ] Voice input?

## Done when
- [ ] (PLAN.md Phase 3) I tell the assistant about a box with its contents (synthetic example in the eval file), approve the card, and get matched items plus stubs. Then "how many models are pending?" returns the correct count.
- [ ] Tool specs prove that write tools only create proposals.
- [ ] `rake ai:eval` runs against the mock provider in CI.

## Implementation notes
**AI layer wired in (2026-11-16), before the rest of the module:**
- Gem `llm_kit` 0.1.0 (`~/projects/llm_kit`, private repo `Riru-isla/llm_kit`, tag `v0.1.0`), replacing `ruby_llm` in the Gemfile. Plain Ruby, no runtime dependencies; Claude would also need `gem "anthropic"` (not added: no key yet). API and examples: the gem's README.
- Keys and models go in `backend/.env` (git ignores it), loaded by `dotenv-rails` in development and test.
- `config/llm.yml`: the Buckets format and `.env` variable names (`LOCAL_MODEL`, `OLLAMA_URL`, `LLM_PROVIDERS`, `GEMINI_API_KEY`...); one task so far, `chat`. The test environment uses fake hosts only.
- `config/initializers/llm_kit.rb`: `LlmKit.configure` with those settings; `on_call` logs each call in `llm_calls` (account, task, provider, model, status, latency, tokens, error; never content) via `LlmCall.record`, under the `context:` passed to `LlmKit::Client` or else `Current.account`.
- Specs: `spec/support/llm_kit.rb` loads `LlmKit::Testing` (`FakeProvider`, `llm_response`, `tool_call`), the base for `rake ai:eval`'s mock provider.
- CI reads the private gem with the `LLM_KIT_TOKEN` repository secret (read-only token). The `Dockerfile` will need the same before any deploy.
- Changing the gem: edit `~/projects/llm_kit`, run its specs, tag a new version, bump the tag here.
