# Reliquary

A personal app for a miniature collection, paints and painting projects.
Rails 8 API (`backend/`) + Vue 3 PWA (`frontend/`). The plan and module specs live in
[`.claude/PLAN.md`](.claude/PLAN.md) and [`.claude/modules/`](.claude/modules/README.md).

## Requirements

| Tool | Version | Notes |
|---|---|---|
| Ruby | 3.4.9 | via asdf (`.tool-versions`) |
| Node | 24.22.2 | via asdf (`.tool-versions`) |
| PostgreSQL | 18 + pgvector | Homebrew, **port 5433** (see below) |
| libvips | any recent | Homebrew, for photo variants |

### PostgreSQL 18 on port 5433

This Mac also runs PostgreSQL 14 on the default port 5432 for other projects, so Reliquary
uses its own PostgreSQL 18 on **5433**. Leave the Postgres 14 service alone.

```sh
brew install postgresql@18 pgvector vips
# set `port = 5433` in /opt/homebrew/var/postgresql@18/postgresql.conf, then:
brew services start postgresql@18
```

`backend/config/database.yml` uses port 5433 unless `DATABASE_PORT` is set (CI sets 5432).

## Setup

```sh
asdf install                       # Ruby and Node from .tool-versions

cd backend
bundle install
bin/rails db:prepare               # creates the app and queue databases
bin/rails db:seed                  # optional: demo login with an invented collection (see below)
bin/rails reliquary:create_user    # your own login; asks for email and password

cd ../frontend
npm install
```

There is no sign-up screen: logins are created with `reliquary:create_user`, and real
accounts start empty.

### Demo data

`bin/rails db:seed` (development only) creates the **demo** login
`demo@example.com` / `reliquary-demo` with a small, entirely invented collection to use
and test the app: 3 games with factions, subfactions and aliases (try searching "IVS"),
15 models (some complete with a placeholder photo, some stubs), 6 boxes (5 bought,
1 not), loose purchases and a partial removal. Running it again adds nothing.

```sh
bin/rails reliquary:demo_reset   # development only: clear the demo collection and seed it again
```

The reset touches only the demo account's collection, never its login or other accounts.
It also has invented paints (brands Acme Paints, Northwind Hobby, Kestrel Colour), owned and on the wishlist.
The data lives in `backend/lib/reliquary/demo_seed.rb`.

## Running

```sh
bin/dev
```

Starts Rails (port 3200), the Solid Queue worker and Vite (port 5200) together. Open
<http://localhost:5200>. Vite proxies `/api` to Rails, so the browser only ever sees one
origin. Ctrl-C stops everything.

### From other devices (Tailscale)

Reliquary is published on the tailnet at
**https://rirus-macbook-pro.sparidae-decibel.ts.net:8443** (tailnet only). It works while
`bin/dev` is running. Port 443 on the same name is the **buckets** app, which is not affected.

```sh
tailscale serve --bg --https=8443 http://127.0.0.1:5200   # set up once; Tailscale remembers it
tailscale serve status                                      # see what is published
tailscale serve --https=8443 off                            # stop publishing Reliquary
```

Vite listens on `127.0.0.1` and accepts `*.ts.net` hosts; Rails allows `*.ts.net` in
development only. A separate `reliquary.<tailnet>.ts.net` name was considered (Tailscale
Services) but needs the Mac to be a tagged device, which is better done in person.

## Tests and checks

Backend (`cd backend`):

```sh
bundle exec rspec          # whole suite; fails below 100% line coverage (report: coverage/index.html)
bundle exec rspec spec/models/user_spec.rb   # one file; the coverage gate only applies to full runs
bin/rubocop
bin/brakeman
```

Frontend (`cd frontend`):

```sh
npm run test:unit          # Vitest, watch mode (test:unit:ci runs once)
npm run type-check
npm run lint               # oxlint + ESLint, with --fix (lint:ci: no fixing)
npm run build              # type-check + production build (PWA service worker included)
npx playwright test        # end-to-end, on its own stack (see below)
```

PWA installability check (Chrome's own check, same as DevTools › Application › Manifest):

```sh
npm run build-only && npm run preview &
PWA_BASE_URL=http://localhost:4200 npx playwright test --project=desktop
```

### Test data never touches development data

- **RSpec** uses the `reliquary_test` database, and each spec rolls back its changes.
- **Playwright** starts its own stack (`bin/e2e-server`): Rails on port 3300 with the
  `reliquary_e2e` database, rebuilt and seeded with the demo collection on every run, photos
  in `backend/tmp/e2e-storage`, and Vite on port 5300. It doesn't need `bin/dev`, and running
  it never changes your development data.

CI (GitHub Actions, `.github/workflows/ci.yml`) runs RSpec with the coverage gate, RuboCop and
Brakeman for the backend; type-check, lint, Vitest and the build for the frontend.
Playwright runs locally only for now.

## Conventions

- Every query goes through `Current.account`; every table has `account_id`.
- API errors: `{ error: { code, message, details } }`; the frontend translates `code`.
- Lists: `{ data: [...], meta: { page, per_page, total, next } }` (`?page=&per_page=`, max 100).
- No hard-coded UI text: everything goes through `t()` with keys in every
  `frontend/src/locales/*.json` (a test and a lint rule enforce it).
- Colors come from `frontend/src/theme/` only. Dark is the default theme.
