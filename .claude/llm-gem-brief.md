# Brief: extract the Buckets LLM layer into a reusable gem

**Done (2026-11-16):** `llm_kit` 0.1.0 in `~/projects/llm_kit` (private repo `Riru-isla/llm_kit`), wired into Reliquary (see 04-assistant, Implementation notes). Buckets still uses its own copy.

Written 2026-11-16 at the end of a Reliquary planning session, for a new session that
builds the gem. Read this first; it is the whole context you need.

## Why
Two apps need the same AI layer: **Buckets** (`~/projects/buckets`, a budgeting app) and
**Reliquary** (`~/projects/Reliquary`, a miniature-painting journal), both Rails 8 APIs.
Buckets already has a working, tested layer; Reliquary is about to build its assistant.
The user wants it as **one gem of our own**, reusable from any project, rather than two
copies or the `ruby_llm` gem.

The user's priority: **local models first** (Ollama on the Mac, e.g. `qwen3.5:9b`). They
have no paid Anthropic API key, so Claude must be **optional**.

## Source to extract (Buckets, read these)
- `backend/app/services/llm.rb`: errors and the provider-neutral `Response`.
- `backend/app/services/llm/config.rb`: reads `config/llm.yml`: providers, per-task order.
- `backend/app/services/llm/client.rb`: runs a task on the first provider that works,
  falls back on `ProviderUnavailable` / `RequestRejected`, logs each call (`Logged`).
- `backend/app/services/llm/providers/openai_compatible.rb`: plain `Net::HTTP`; Ollama,
  LM Studio, Gemini, DeepSeek, Kimi, OpenAI.
- `backend/app/services/llm/providers/anthropic.rb`: Claude through the `anthropic` gem.
- `backend/config/llm.yml`: the config format and the `.env` variable names (keep them).
- The tool loop in `backend/app/services/assistant/chat.rb` (`answer`, `run_tool`,
  `MAX_TOOL_ROUNDS = 5`): generic enough to live in the gem.
- Their specs under `backend/spec/` (find them with `grep -rl Llm backend/spec`).

Don't take Buckets' tools, system prompt, prefill builders, controller or frontend:
those stay in each app.

## What the gem must be
- **App-neutral:** no Rails models, no `household`. Things each app differs on are injected:
  - **Config:** the app passes its settings (a hash from its own `config_for(:llm)`), same
    format as Buckets' `llm.yml` (providers with `adapter`, `model`, `api_key`, `base_url`,
    `requires_key`, `effort`, `reasoning_effort`, `timeout`; `tasks` with `providers`).
  - **Logging:** a callback/hook instead of `LlmCall.create!(household: ...)`; Buckets
    logs per household, Reliquary per account. Metadata only (provider, model, task,
    latency, tokens, status, error), never message content.
- **Claude optional:** the `anthropic` gem must not be a hard dependency. Load it only
  when an `anthropic` provider is configured (e.g. `require` inside the adapter with a
  clear error if missing), so a local-only app never needs it.
- **Keep the behaviour Buckets has:** fallback order, `prefer:` (a provider picked by the
  user goes first, the rest stay as fallbacks), `choices_for(task)` for a model picker,
  provider-neutral messages (`user` with optional images, `assistant` with `tool_calls`
  and `native`, `tool_results`), stop reasons, the tool loop with a round limit and
  "no more tools" on the last round.
- **Tests in the gem:** RSpec, WebMock, no real API calls, high coverage (the user keeps
  100% line coverage in their apps).

## Decisions still open (ask the user)
- **Name** of the gem and repo (suggested: `llm_kit`), in `~/projects/<name>`.
- **Distribution:** start with a local `path:` dependency from Reliquary; later a private
  GitHub repo with version tags (`git:` + `tag:` in each Gemfile).
- **Ruby/Rails versions:** match the apps (Ruby 3.4, Rails 8.1).

## Out of scope for this session
- Changing Buckets to use the gem: a separate step, only when the user asks, running
  Buckets' tests then.
- Reliquary's assistant (tools, system prompt, saved conversations, chat panel): built
  afterwards in Reliquary on top of the gem (spec in Reliquary
  `.claude/modules/04-assistant.md`).

## Working agreements (from the user)
- Go step by step; stop for review after each part.
- Ask before adding dependencies.
- Commit on `main` (no feature branches); never push unless asked.
- Never read or copy API keys out of `.env` files; the user copies keys themselves.
