# 00 · Foundation

**Status:** done
**Depends on:** —

## Purpose
Everything the other modules stand on: dev environment, login, account scoping, API conventions, the app shell and navigation, the design system, the PWA, and CI. After this module, any feature module can be added without touching plumbing.

## Current state (as of 2026-11-07)
- `backend/`: Rails 8.1.4 API-only app, module `Reliquary`, PostgreSQL, Solid Queue/Cache/Cable. Generated with `-T --skip-git --skip-kamal --skip-ci`, so it has no test framework yet, no Kamal and no CI.
- `frontend/`: Vue 3 + Vite + TypeScript, Pinia, Vue Router, Vitest, Playwright, ESLint, oxlint, Prettier. Package name `reliquary`. Still contains the create-vue demo pages.
- The root `.gitignore` covers the Rails ignores, because the backend has no `.gitignore` of its own.
- Toolchain: Ruby 3.4.9, Node 24.22.2 (installed via asdf; the global default is 24.2.0, so the repo pins 24.22.2 in `.tool-versions`), PostgreSQL 14 (Homebrew), replaced for this app by PostgreSQL 18 (see "Decisions").
- Initial commit `248fbc7` is on `main`.

## Scope

### Dev environment
- Install PostgreSQL 18, pgvector and libvips (Homebrew). Postgres 18 runs on **port 5433**, next to the existing Postgres 14 on 5432, which holds other projects' databases and must not be touched.
- Backend gems listed in PLAN.md: `rspec-rails`, `factory_bot_rails`, `webmock`, `simplecov`, `neighbor`, `ruby_llm`. Add `ruby_llm` and `neighbor` now, unused until modules 04 and 05.
- Enable the `vector` and `pg_trgm` extensions in a reversible migration.
- `bin/dev` at the repo root starts Rails (3200), Vite (5200) and the Solid Queue worker together.
- The Vite dev server proxies `/api` to Rails, so the browser only ever sees one origin.

### Auth and accounts
- Use the Rails 8 authentication generator, adapted for API mode: add the cookie and session middleware back, and use an HttpOnly, `SameSite=Lax` session cookie.
- Tables: `accounts`, `users` (`account_id`) and `sessions`.
- Set `Current.account` from the session user. All data access goes through `Current.account.<association>`, never a global `Model.find`. No `default_scope`.
- No sign-up screen. A rake task (`rake reliquary:create_user`) prompts for the email and password interactively, so real credentials never end up in code or seeds. Seeds create a synthetic demo account only.
- API: `POST /api/v1/session` (login), `DELETE /api/v1/session` (logout), `GET /api/v1/me`.

### API conventions (shared by every module)
- Error shape: `{ error: { code, message, details } }`, rendered by one concern.
- Pagination: `pagy`, wrapped in one shared concern. Every list response is `{ data: [...], meta: { page, per_page, total, next } }`.
- Filtering and sorting: explicit, named model scopes (`by_status`, `search_name`, …) mapped from allowlisted params in each controller. No Ransack.
- A base controller for `/api/v1` with authentication, account scoping and error handling.

### Frontend shell
- A typed API client (`src/api/`) built on `fetch`, with the shared error type and 401 handling (redirects to login).
- Auth store (Pinia), login screen and route guard.
- App shell: on phones, a bottom tab bar; on wider screens, a side rail. Tabs: **Collection · Paints · Workbench · Assistant · More** (More holds Settings and later screens). Tabs for modules that aren't built yet stay hidden. The tab names are provisional (see "Decisions").
- UI kit: install the library chosen in "Decisions" and set up its theme, with Reliquary's color tokens defined in one place.
- A small set of app-level wrapper components on top of the library (PageHeader, EmptyState, StatusBadge, ListItem), so screens look consistent. Each gets a short Vitest test.
- Remove the create-vue demo pages.

### Theme
- **Dark is the default.** A light theme is available through a toggle (Settings, and temporarily in the More tab until module 07 exists). The choice is remembered per device.
- Both themes come from the same color tokens; no screen hard-codes colors.

### Internationalization (i18n)
- `vue-i18n` from day one. Locale files in `frontend/src/locales/` (`en.json` and `es.json` to start), with keys namespaced by module (`collection.*`, `paints.*`, `common.*`).
- **No hard-coded user-facing text** in components. Every string goes through `t()`.
- Language: follows the browser language, falls back to English, and can be changed in a language selector. Adding a language means adding a locale file and an entry in the selector.
- A Vitest test fails if any locale file is missing keys that `en.json` has. This is the safety net for forgetting a translation.
- The backend returns error **codes**, and the frontend translates them. Rails does not translate user-facing text.
- Dates and numbers are formatted with `Intl` for the active locale.

### PWA
- `vite-plugin-pwa`: manifest with `name` and `short_name` both "Reliquary", theme color, and placeholder icons (192, 512, maskable).
- Service worker registered and precaching the app shell. Offline data caching is postponed (module 99).

### CI
- GitHub Actions in `.github/workflows/ci.yml` at the repo root: a backend job (Postgres 18 service with pgvector image, RSpec with the 100% coverage gate, RuboCop) and a frontend job (type-check, lint, Vitest, build). Playwright stays local for now.

## Business rules
- A user can never read or change another account's data. Request specs prove this with two accounts.
- Every new table has `account_id` (NOT NULL, indexed, foreign key).

## Out of scope
- Any domain tables (catalog, paints, …): those belong to modules 01+.
- Deployment and HTTPS (PLAN.md open decision 1).
- Settings UI: module 07.

## Decisions (2026-11-07)
- **UI kit: PrimeVue 4.5**, themed from the Aura preset with Reliquary color tokens. (2026-11-11: PrimeVue 5 was considered, but since July 2026 it is no longer MIT: it needs a Community License key from primeui.dev, renewed yearly, and shows a notice without one. 4.5 stays MIT with no key. Revisit only if 4.5 becomes a problem.) Build custom components only where PrimeVue has nothing suitable (for example the bottom tab bar and the pin editor). Reason: library components are better tested and handle accessibility, keyboard and edge cases. PrimeVue's own built-in text (for example "No results") is translated through its locale option, in sync with `vue-i18n`.
- **Pagination: `pagy`.** Filtering uses explicit scopes, not Ransack.
- **Theme:** dark by default; light also available.
- **i18n:** from day one, with English and Spanish to start (see the "Internationalization" section).
- **Icons:** Lucide (`lucide-vue-next`).
- **PostgreSQL 18** (2026-11-11), instead of 14: Homebrew's pgvector only builds for 17 and 18, and 14 reaches end of life. It runs on port 5433 so the Postgres 14 used by other projects keeps working.
- **100% backend line coverage** (2026-11-11), enforced by SimpleCov locally and in CI.
- **Tabs:** Collection · Paints · Workbench · Assistant · More. The names are provisional: "Collection" may be renamed (the user sees paints as part of the collection too). Revisit once more modules exist.

## Approved dependencies for this module
Approved, so no need to ask again. Anything else still needs asking (PLAN.md section 12).
- **Backend gems:** `rspec-rails`, `factory_bot_rails`, `webmock`, `simplecov`, `neighbor`, `ruby_llm`, `pagy`
- **Frontend packages:** `primevue` 4.5 plus its theme package (`@primeuix/themes` 1.x, Aura preset; both MIT), `vue-i18n`, `lucide-vue-next`, `vite-plugin-pwa`
- **System:** `postgresql@18`, `pgvector` and `vips` (Homebrew)

## Open questions
None. All resolved on 2026-11-07.

## Done when
- [x] `bin/dev` starts everything. Opening `http://localhost:5200` shows the login screen.
- [x] I can log in with a user created by the rake task, see the app shell with an empty Collection page, and log out.
- [x] A request spec proves account A cannot read account B's data.
- [x] The PWA manifest is valid (Chrome DevTools › Application › Manifest shows no installability errors; Lighthouse no longer has this check).
- [x] Backend line coverage is 100%, and the suite fails below it.
- [x] CI is green on both jobs.
- [x] The root README explains setup and the common commands.

## Implementation notes
Built on 2026-11-11.

**Backend**
- PostgreSQL 18.6 + pgvector 0.8.7 (Homebrew) on port 5433; `DATABASE_PORT`/`DATABASE_HOST` override it (CI uses 5432). Development has a separate queue database (`reliquary_development_queue`) so `bin/jobs` runs Solid Queue like production; tests use the `:test` job adapter.
- Gems: `pagy` 43, `neighbor`, `ruby_llm` (replaced on 2026-11-16 by our own `llm_kit`, see 04-assistant), `bcrypt` (enabled by the auth generator), `rspec-rails`, `factory_bot_rails`, `webmock`, `simplecov`.
- Auth: the Rails 8 generator, adapted for JSON. `Authentication` renders a 401 error instead of redirecting. The signed session cookie is HttpOnly, `SameSite=Lax`, and `Secure` in production. Login is rate-limited (10 per 3 minutes → `rate_limited`). The generator's HTML controllers, password-reset controller/mailer and ActionCable connection were removed (changing the password belongs to module 07).
- Endpoints: `POST/DELETE /api/v1/session`, `GET /api/v1/me`; unknown `/api/v1/*` paths return the JSON `not_found` error.
- `Api::V1::BaseController` = `ErrorRendering` (error shape; validation errors give per-field codes in `details`, from `errors.details`) + `Authentication` + `Paginated` (`render_page(scope, serializer)`, `?page=&per_page=`, 25 by default, 100 max). Serializers are plain modules with `.call(record)` in `app/serializers/`.
- `Current.account` comes from the session's user. `sessions` has no `account_id`: it is auth plumbing that belongs to a user, and the spec lists `account_id` only on `users`.
- `rake reliquary:create_user` asks for account name (default "My collection", reused if it exists), email, password and confirmation (hidden on a terminal). Logic in `lib/reliquary/user_creator.rb`.
- Seeds: the synthetic demo login `demo@example.com` / `reliquary-demo`, development only.
- Cross-account proof: `spec/requests/api/v1/base_controller_spec.rb` uses a test-only endpoint over `Current.account.users` (no domain tables exist yet). Each module adds real cross-account specs for its endpoints.
- Coverage: `SimpleCov.start` in `spec/rails_helper.rb`, settings in `.simplecov`, all of `app/` and `lib/` eager-loaded so untested files count. The 100% line gate is set in an `after(:suite)` hook: it applies when the whole suite runs and always when `CI` is set, so running one spec file doesn't fail. Verified that a full run with an uncovered method exits non-zero. Branch coverage is reported (currently 100%) but not enforced.

**Frontend**
- Packages: `primevue` 4.5.5 + `@primeuix/themes` 1.2.5 (MIT; v5 rejected for its license, see Decisions), `vue-i18n` 11, `lucide-vue-next` 1, `vite-plugin-pwa` 2.
- Theme: `src/theme/preset.ts` (Aura with an amber primary on zinc dark / stone light surfaces) and `src/theme/tokens.css` (app variables built only from the preset's). Dark is the default; `<html class="app-dark">` toggles it. The choice is stored per device (`reliquary.theme`), with storage failures tolerated.
- i18n: `src/locales/en.json`, `es.json`. Language = saved choice, else the first supported browser language, else English; the selector shows each language's own name (`Intl.DisplayNames`). PrimeVue's built-in text comes from each locale's `primevue` section. Dates and numbers: `src/i18n/format.ts` (Intl).
- Safety nets: a Vitest test fails when a locale misses or adds keys versus `en.json`, and ESLint's `vue/no-bare-strings-in-template` fails on hard-coded template text.
- API client `src/api/client.ts`: `apiRequest` (same-origin cookie, JSON), `ApiError { status, code, details }` (`network_error` / `server_error` when the server didn't send the error shape), a global 401 handler that clears the user and goes to login (login and the session check opt out). `errorMessageKey` maps a code to `errors.<code>`.
- Router guard checks the session once (`GET /me`), sends signed-out users to `/login?redirect=…` and only follows in-app redirects after login.
- Shell: `AppNav` is the bottom tab bar on phones and a side rail from 768px. Visible tabs: Collection and More (`src/navigation/tabs.ts`, the others are `enabled: false`). More holds the theme switch, language selector and sign out until module 07.
- Wrappers in `src/components/ui/` (PageHeader, EmptyState, StatusBadge → PrimeVue Tag, ListItem), each with a Vitest test. 54 Vitest tests in total.
- PWA: manifest `name`/`short_name` "Reliquary", standalone, placeholder icons (192, 512, maskable 512, apple-touch) drawn with libvips. The service worker precaches the app shell only; `/api` is never cached. Chrome reports no installability errors on a production build (`e2e/login.spec.ts`, via the DevTools protocol).
- Playwright: login (wrong password, then right), session survives a reload, More, sign out, protected page redirects to login. Runs on a desktop and a phone (Pixel 7) viewport. Chromium only.

**Repo**
- Root `.tool-versions` pins Node 24.22.2 and Ruby 3.4.9 (the global Node default, 24.2.0, is below what the frontend requires).
- `bin/dev` is a plain bash script (no foreman): prefixes each process's output and stops all of them on Ctrl-C.
- CI: `.github/workflows/ci.yml` as specified, plus Brakeman. Not run yet: it needs a push to GitHub.

**Deviations from the spec**
- Only the cookie middleware was added back, not the Rack session store: the session lives in the `sessions` table and nothing uses the Rack session.
- No password reset screen or emails (no mail delivery in this app; module 07 covers changing the password).

**Later changes (2026-11-12)**
- Ports moved so Reliquary runs next to the buckets app: Rails 3200, Vite 5200, preview 4200.
- Published on the tailnet at `https://rirus-macbook-pro.sparidae-decibel.ts.net:8443` (`tailscale serve`); Vite listens on 127.0.0.1 and accepts `*.ts.net` hosts, Rails allows them in development. A separate `reliquary.<tailnet>.ts.net` name needs Tailscale Services and a tagged Mac; postponed until the user is at home.
- `gssencmode: disable` in `database.yml`: Solid Queue's forked worker and dispatcher had been crashing on macOS since this module was built (see module 01 notes).

**CI (2026-11-12)**
- First push by the user; GitHub Actions run 43257223003 green on both jobs (backend 2m04s, frontend 1m15s). Actions bumped to `checkout@v7` / `setup-node@v7` afterwards (v4 ran on a deprecated Node 20).

**Follow-ups**
- The Vue DevTools button shows at the bottom of the screen in development and overlaps the tab bar on phone sizes. It's dev-only; remove `vueDevTools()` from `vite.config.ts` if it gets in the way.
