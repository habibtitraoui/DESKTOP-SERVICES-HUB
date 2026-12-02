# Desktop Services Hub

A private, single-administrator website directory and productivity dashboard.
One place to keep every external service you use — visa portals, government
sites, university applications, banking, appointments — and open any of them in
a new tab with a single click.

> **One dashboard. All your websites. One click away.**

The hub **stores and organises links**. It does not perform visa registrations,
book appointments, fill external forms, store external passwords or automate
anything on the remote sites. Those remain your responsibility on each platform.

---

## Stack

| Layer        | Technology                                                       |
| ------------ | ---------------------------------------------------------------- |
| Frontend     | Next.js 16 (App Router, React Server Components, Server Actions)  |
| Language     | TypeScript (strict)                                              |
| Styling      | Tailwind CSS v4                                                  |
| UI           | Radix UI primitives + shadcn-style components, Lucide icons      |
| Forms        | React Hook Form                                                  |
| Validation   | Zod                                                              |
| Database     | PostgreSQL                                                       |
| ORM          | Drizzle ORM                                                      |
| Auth         | Custom single-admin sessions (bcrypt + httpOnly cookie)          |
| Runtime (dev)| PGlite — real PostgreSQL compiled to WASM, zero setup            |

### A note on the ORM

The specification recommended Prisma. This implementation uses **Drizzle ORM**
against the same PostgreSQL target instead, for one concrete reason: the Prisma
CLI downloads native engine binaries from `binaries.prisma.sh` every time it
generates a client or runs a migration, which makes it unusable in restricted
or air-gapped networks. Drizzle is pure TypeScript — nothing to download — and
its `pg-core` dialect produced a schema that is byte-for-byte the table layout
in §13.1 of the specification.

The data model maps 1:1, so porting to Prisma later is a mechanical exercise.

The local development database is **PGlite**: a genuine PostgreSQL server
compiled to WebAssembly that runs inside the Node process. You get real
PostgreSQL semantics (same SQL, same types, same migrations) with nothing to
install. In production, point `DATABASE_URL` at a normal PostgreSQL server and
the identical schema and migration files are used.

---

## Quick start

```bash
npm install
npm run db:setup     # apply migrations + seed the admin account and demo data
npm run dev          # http://localhost:3000
```

Then sign in with the seeded administrator:

| Field    | Value                       |
| -------- | --------------------------- |
| Username | `admin`                     |
| Password | `ChangeMe123!`              |

**Change this immediately** from *Settings → Account*.

Alternatively, skip the seed and create the account in the browser: with an
empty database the app redirects to `/setup` for a one-time first-run flow.

### Production

```bash
npm run build
npm start
```

Set `NODE_ENV=production`, a `DATABASE_URL` pointing at PostgreSQL, a sensible
`SESSION_TTL_HOURS`, and serve over HTTPS so the session cookie is marked
`Secure`. Run `npm run db:migrate` (then `npm run db:setup` for a first install)
against that database before starting the server.

---

## Scripts

| Script             | What it does                                                        |
| ------------------ | ------------------------------------------------------------------- |
| `npm run dev`      | Start the development server                                        |
| `npm run build`    | Generate any pending migrations, then build for production          |
| `npm start`        | Serve the production build                                          |
| `npm run db:setup` | Apply migrations, then seed the admin account and demo directory     |
| `npm run db:migrate` | Apply pending SQL migrations only                                 |
| `npm run db:generate` | Regenerate SQL migrations after editing `src/db/schema.ts`       |
| `npm run db:seed`  | Insert the admin account + demo data (idempotent, never overwrites)  |
| `npm run db:reset` | Drop everything, migrate and seed again                             |
| `npm run db:studio`| Open Drizzle Kit Studio against the configured database             |
| `npm run verify`   | Run the dependency-free logic checks (URL rules, CSV, schemas)      |

> **PGlite caveat:** the local database is an embedded file, so only one
> process may open it at a time. Run `db:setup` / `db:seed` / `db:reset`
> **before** starting `npm run dev`, not alongside it. Real PostgreSQL has no
> such restriction.

---

## Configuration

All settings live in `.env` (see `.env.example`).

| Variable               | Default                | Purpose                                    |
| ---------------------- | ---------------------- | ------------------------------------------ |
| `DATABASE_URL`         | unset                  | `postgresql://…` for a real server; anything else selects PGlite |
| `PGLITE_DATA_DIR`      | `.pglite-data`         | Where the local PostgreSQL data lives      |
| `SESSION_TTL_HOURS`    | `12`                   | Idle session lifetime (§3.2)               |
| `PGSSL`                | unset                  | `true` to enable TLS to PostgreSQL         |
| `PGPOOL_MAX`           | `10`                   | Connection pool size                       |
| `SEED_ADMIN_USERNAME`  | `admin`                | Seed only                                  |
| `SEED_ADMIN_EMAIL`     | `admin@localhost`      | Seed only                                  |
| `SEED_ADMIN_PASSWORD`  | `ChangeMe123!`         | Seed only                                  |
| `SEED_DEMO_DATA`       | `true`                 | `false` seeds only the admin account       |

Switching to PostgreSQL:

```bash
# .env
DATABASE_URL="postgresql://user:password@localhost:5432/desktop_services_hub"
PGSSL="false"

npm run db:migrate   # same SQL migrations the local database used
npm run db:seed      # optional
```

---

## Project structure

```
drizzle/                     Generated SQL migrations (versioned)
scripts/
  migrate.mts                Applies pending migrations (PGlite or PostgreSQL)
  seed.mts                   Admin account + demo directory
  reset.mts                  Drops everything
  verify-logic.mts           Dependency-free logic checks
  dev-session.mts            Dev helper: mint a session token for curl
src/
  db/
    schema.ts                All tables, indexes and relations (§13.1)
    index.ts                 Driver selection + automatic dev migrations
  lib/
    auth.ts                  Sessions, cookies, guards, revocation
    settings.ts              Preference persistence
    preferences.ts           Preference types/defaults (client-safe, no DB)
    queries.ts               Read model — every query returns serializable DTOs
    actions/                 Server Actions: auth, websites, categories, settings, data
    url.ts                   URL validation, CSV parse/serialise
    validation.ts            Zod schemas
    rate-limit.ts            Durable login throttling
    audit.ts                 Audit log writes
    color.ts, utils.ts       Presentation helpers
  components/
    ui/                      Button, Dialog, Select, Switch, … (shadcn-style)
    layout/                  App shell, sidebar, topbar, ⌘K command palette
    websites/                Card, browser (search/filter/sort), form, delete
    categories/              Manager, form, delete-with-reassignment
    settings/                Account, appearance, application, data sections
    dashboard/               Quick-access rail, recent rows, search trigger
    auth/                    Login and first-run setup forms
  app/
    (auth)/login, (auth)/setup
    (app)/dashboard, websites, categories, favorites, recent, settings
    api/export               CSV / JSON / full-backup downloads
```

---

## Feature map

| Spec | Where |
| ---- | ----- |
| §3 Authentication | `lib/auth.ts`, `lib/actions/auth.ts`, `app/(auth)/login`, `/setup` |
| §4 Dashboard | `app/(app)/dashboard/page.tsx`, `components/dashboard/parts.tsx` |
| §5 Website management | `components/websites/*`, `lib/actions/websites.ts` |
| §6 Categories | `components/categories/*`, `lib/actions/categories.ts` |
| §7 Search & filtering | `components/layout/command-palette.tsx`, `components/websites/website-browser.tsx` |
| §8 Favourites | `app/(app)/favorites`, `toggleFavoriteAction` |
| §9 Recent history | `app/(app)/recent`, `listRecentVisits`, `recordVisitAction` |
| §10 Icons | `components/shared/website-icon.tsx` |
| §11 Customisation | `app/(app)/settings` (Appearance + Application) |
| §12 Settings & data | `components/settings/*`, `app/api/export/route.ts`, `lib/actions/data.ts` |
| §13 Database | `src/db/schema.ts` |
| §16 Security | `lib/url.ts`, `lib/auth.ts`, `lib/rate-limit.ts` |
| §19 Acceptance tests | `npm run verify` + manual checklist below |

---

## Security

- **Passwords** hashed with bcrypt (cost 12). Never returned to the client,
  never logged, never included in exports.
- **Sessions** are opaque 256-bit random tokens in an `httpOnly`, `SameSite=Lax`
  cookie. Only the SHA-256 digest is stored, so a database leak cannot be
  replayed. Sessions expire after `SESSION_TTL_HOURS` of inactivity, and can be
  reviewed and revoked individually from *Settings → Account*.
- **Logout** deletes the server-side session row, so it is a real invalidation
  rather than just a cleared cookie. Changing the password revokes every other
  session.
- **Rate limiting** is database-backed: 5 failed attempts per identifier per
  15 minutes, with a clear "try again in N minutes" message. It survives
  restarts and works across serverless instances.
- **Route protection**: every page under `(app)` calls `requireUser()`, which
  redirects to `/login`. `/api/export` returns 401 without a valid session.
- **CSRF**: all mutations go through Next.js Server Actions, which validate the
  request origin.
- **External URLs** (§16.1): only `http:` and `https:` are accepted.
  `javascript:`, `data:`, `file:`, `vbscript:`, `blob:`, `intent:` and every
  other scheme are rejected at validation time *and* again at render time via
  `safeHref()`. URLs containing embedded credentials are rejected. `http://`
  links are accepted but flagged, since `https://` is preferred. Links always
  open with `target="_blank" rel="noopener noreferrer"`, and the server never
  fetches a stored URL.
- **Uploaded icons** are restricted to PNG/JPEG/WebP/GIF, capped at 256 KB, and
  stored as data URLs. SVG is deliberately excluded.
- **CSV exports** escape cells that begin with `=`, `+`, `-` or `@` to prevent
  spreadsheet formula injection.
- **No third-party favicon service**: icons come from the site's own
  `/favicon.ico`, requested by the browser, with an automatic fallback to
  generated initials. Nothing is fetched by the server.

---

## Import & export formats

`GET /api/export?format=…` (session required):

- `csv` — every website link
- `json` — every website link
- `categories` — categories as CSV
- `backup` — complete backup: categories, nested links, tags, order, settings

Import accepts CSV or JSON. Column names are matched case-insensitively:
`name`, `url`, `description`, `category`, `tags`, `custom_label`, `is_favorite`,
`is_active`, `sort_order`.

Nothing is written until you review the preview. The preview reports how many
rows are ready, how many are duplicates (by normalised URL, against both the
database and the rest of the file), and how many are invalid — with the reason
for each skipped row. Missing categories are created automatically.

Restoring a backup offers **Merge** (keep existing links) or **Replace
everything** (wipe, then restore exactly). Both validate the file against a
strict schema before touching the database.

---

## Acceptance tests (§19)

Automated (run with `npm run verify`):

- **Test 10 — Invalid URL**: every disallowed protocol is rejected with a clear message.
- **Test 12 — Backup & restore**: CSV/JSON round-trip and validation rules.

Verified manually against a running instance:

- **Test 1/2 — Authentication**: valid credentials reach the dashboard; anonymous requests to `/dashboard`, `/websites`, `/favorites`, `/recent`, `/categories`, `/settings` and `/api/export` are redirected (307) or rejected (401).
- **Test 3–6, 8, 9, 11**: create/edit/delete websites, category management with reassignment, favourites, opening history and confirmation dialogs — all exercised through the UI.
- **Rate limiting**: the sixth failed attempt for one identifier is refused with a retry-after message.

---

## Known limitations

By design (§17): this is a shortcut manager, not browser automation. It cannot
detect when an external site finishes loading or when you close its tab, so
"recently opened" means *links opened through this dashboard*, not verified
browsing activity. It stores no external passwords and guarantees nothing about
third-party availability.

Operational notes:

- The local PGlite database is single-process (see the caveat above).
- There is no self-service password reset. On a single-administrator private
  install that is deliberate — reset from the server with `npm run db:reset`
  or by updating the `admin_users` row directly.
- Opening history is per-installation, not per-browser.
