# ShadTech — Installation and Setup Guide

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Baseline:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29)  
**Source of truth:** `package.json`, `apps/platform/package.json`, `apps/platform/scripts/dev-db.ts`, `apps/platform/.env.example`, `apps/platform/prisma/`, and the current working tree.

This guide was written from static inspection. During documentation preparation no install, build, test, seed, migration, database query, deployment, or Git state change was executed.

---

## 1. Scope and important repository facts

| Fact | Consequence for setup |
|---|---|
| Active application is `apps/platform` | Use the `platform` workspace for development, database, and verification commands. |
| `backend` and `apps/web` are legacy/parallel stacks | Root commands without `-w platform` or without the `db:platform:*` prefix generally target the legacy backend/web, not this application. |
| Root `npm run build` builds `backend` and `web` only | It is **not** the ShadTech platform build. Use `npm run build -w platform`. |
| npm workspaces with lockfileVersion 3 | Install dependencies once at the repository root. |
| Node `>=22` required; `.nvmrc` is `22` | Use Node 22 or later. |
| Development database is embedded PostgreSQL | Start it with the platform `dev:db` script before Prisma commands. |
| Cloud deployment is proposed, not configured | No platform Dockerfile, compose service, provider manifest, domain, HTTPS configuration, or public URL exists in the baseline. |

---

## 2. Prerequisites

1. **Node.js 22 or later.** `package.json:11-13` declares `"node": ">=22"`; `.nvmrc` selects `22`.
2. **npm** with workspace support. The repository uses npm workspaces (`package.json:6-10`).
3. A local checkout of the working tree, with the uncommitted user changes preserved. Do not reset, clean, stash, or overwrite pre-existing local work.
4. Permission to create a local persistent database directory under `apps/platform/.pgdata`.

No real credentials, tokens, or secret values are required in this document. Environment-variable **names** only are listed.

---

## 3. Actual scripts

### 3.1 Root `package.json` scripts

| Script | Command target | Relevance |
|---|---|---|
| `dev:db` | `@shadtech/backend` | Legacy backend dev DB — do **not** use for the platform |
| `dev:api` | `@shadtech/backend` | Legacy API |
| `dev:web` | `@shadtech/web` | Legacy web app |
| `db:generate` | `@shadtech/backend` | Legacy Prisma generate |
| `db:migrate` | `@shadtech/backend` | Legacy Prisma migrate |
| `db:deploy` | `@shadtech/backend` | Legacy Prisma deploy |
| `db:seed` | `@shadtech/backend` | Legacy seed |
| `db:studio` | `@shadtech/backend` | Legacy Prisma Studio |
| `db:reset` | `@shadtech/backend` | Legacy reset |
| `build` | backend + web | Does **not** build `apps/platform` |
| `typecheck` | all workspaces with the script | Includes platform typecheck when present |
| `test` | `@shadtech/backend` | Legacy backend tests |
| `format` | repository root | Prettier write |
| `format:check` | repository root | Prettier check |
| `dev:platform` | `platform` | Correct way to start the platform from the repository root |
| `db:platform:generate` | `platform` | Platform Prisma generate |
| `db:platform:migrate` | `platform` | Platform Prisma migrate dev |
| `db:platform:seed` | `platform` | Platform seed — see the warning in §6 |

### 3.2 `apps/platform/package.json` scripts

| Script | Command | Purpose |
|---|---|---|
| `dev` | `next dev` | Development server |
| `build` | `next build` | Production build of the platform |
| `start` | `next start` | Serve an existing platform build |
| `lint` | `eslint` | Platform lint |
| `dev:db` | `ts-node ... scripts/dev-db.ts` | Start embedded PostgreSQL in the foreground |
| `db:generate` | `prisma generate` | Generate Prisma Client |
| `db:migrate` | `prisma migrate dev` | Create/apply migrations during local schema development |
| `db:deploy` | `prisma migrate deploy` | Apply checked migrations to a target database |
| `db:seed` | `prisma db seed` | Seed demo data — restricted use only |
| `check:i18n` | `ts-node ... scripts/check-i18n.ts` | Dictionary parity check |
| `test:tenant` | `ts-node ... scripts/security/tenant-isolation.test.ts` | DB-touching isolation check; isolated environment required |
| `test:roles` | `ts-node ... scripts/security/role-management.test.ts` | Role-management check |
| `test:user-control` | `ts-node ... scripts/security/user-control.test.ts` | DB-touching user-control check |
| `test:super-admin-phase2` | `ts-node ... scripts/security/super-admin-phase2.test.ts` | Super-admin security check |
| `test:concurrency` | `ts-node ... scripts/security/concurrent-sessions.test.ts` | DB-touching concurrency check |
| `test:unit` | `vitest run` | Unit tests |
| `test:unit:watch` | `vitest` | Unit tests in watch mode |
| `test:e2e` | `playwright test` | Browser smoke/E2E tests; requires a running server |
| `db:studio` | `prisma studio` | Prisma Studio |
| `db:reset` | `prisma migrate reset` | Destructive local reset |
| `typecheck` | `tsc --noEmit` | TypeScript check |

Platform workspace scripts can be invoked from the repository root with `npm run <script> -w platform`, or from `apps/platform` with `npm run <script>`.

---

## 4. Installation

From the repository root:

```bash
node --version
npm --version
npm install
```

`npm install` resolves all workspace dependencies from `package-lock.json`. No random upgrades, force flags, or `legacy-peer-deps` workarounds are part of the documented baseline.

> The documentation phase did **not** run this command. Dependency advisories historically reported in the repository remain open and require separate verification and approval before remediation.

---

## 5. Environment configuration

1. Copy `apps/platform/.env.example` to `apps/platform/.env`.
2. Fill values locally using a secret manager or local file; never commit `.env` and never paste real values into reports or tickets.
3. Restart the development server after changing environment variables.

### 5.1 Required for local startup

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection used by Prisma |
| `BETTER_AUTH_SECRET` | Better Auth secret |
| `BETTER_AUTH_URL` | External/auth base URL used by Better Auth |
| `NEXT_PUBLIC_APP_URL` | Public application base URL used by the UI |

### 5.2 Optional or integration-dependent variables

| Variable name(s) | Purpose / baseline note |
|---|---|
| `PASSWORD_RESET_WEBHOOK_URL`, `PASSWORD_RESET_WEBHOOK_TOKEN` | Reset-delivery webhook. Production password reset fails closed when unconfigured. |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | AI assistant. Empty key displays “Not configured”. |
| `UPLOADTHING_TOKEN` | UploadThing handler; leave empty to hide unavailable upload controls. |
| `TRUSTED_PROXIES` | Comma-separated proxy IPs/CIDRs for client-IP resolution. Empty means no forwarded headers are trusted. |
| `SHOW_DEMO_CREDENTIALS` | Set to a false value to hide the development demo panel. |
| `NODE_ENV` | Runtime mode; secure cookies are used in production. |
| `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_ADDRESS`, `NEXT_PUBLIC_SOCIAL_LINKEDIN`, `NEXT_PUBLIC_SOCIAL_X`, `NEXT_PUBLIC_SOCIAL_INSTAGRAM` | Public contact details; leave empty until configured. |
| `PAYMENT_WEBHOOK_SECRET` and provider credentials | Declaration only; **no real payment gateway is implemented**. |
| `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_ID` | Integration readiness declaration only. |
| `RMM_API_URL`, `RMM_API_TOKEN` | Integration readiness declaration only; explicit customer consent still required for remote access. |
| `MONITORING_WEBHOOK_URL` | Integration readiness declaration only; `/status` is not live telemetry. |
| `SMS_API_KEY` | Integration readiness declaration only. |
| `ALLOW_DEMO_SEED` | Override for the seed production guard. Do **not** set it in any verified or production environment. |

Keep `DATABASE_URL` consistent with the embedded database endpoint declared in `scripts/dev-db.ts` and described in `apps/platform/docs/SETUP.md`. The script uses a persistent `apps/platform/.pgdata` directory and accepts `PGPORT`, `PGUSER`, `PGPASSWORD`, and `PGDATABASE` process variables. Their values are intentionally not reproduced here.

---

## 6. Local database setup

### 6.1 Start the embedded development database

From the repository root:

```bash
npm run dev:db -w platform
```

Or from `apps/platform`:

```bash
npm run dev:db
```

The script initialises the local PostgreSQL cluster on first run, starts it, creates the development database if absent, and remains in the foreground. Stop it with `Ctrl+C`. Keep this terminal open while using Prisma or the application.

Do not confuse this with root `npm run dev:db`, which targets the legacy backend.

### 6.2 Generate the Prisma Client

From the repository root:

```bash
npm run db:platform:generate
```

Equivalent platform-scoped command:

```bash
npm run db:generate -w platform
```

Run `prisma generate` after any schema change before starting or building the app.

### 6.3 Apply migrations

For a local, isolated development database while changing the schema:

```bash
npm run db:platform:migrate
```

Equivalent:

```bash
npm run db:migrate -w platform
```

For an existing set of reviewed migrations, such as a throwaway staging database:

```bash
npm run db:deploy -w platform
```

Guidance:

- `prisma migrate dev` creates a new migration and is suitable for local schema iteration.
- `prisma migrate deploy` applies existing migrations without creating new ones; use it only after reviewing the migration set.
- The baseline records ten platform migration directories and potential schema/migration drift on user permission arrays. Schema and several migration directories are uncommitted user work; preserve them and do not apply them to a verified database without explicit approval and an isolated test target.
- Platform migrations are **not** applied by the current CI workflow.

### 6.4 Seed — restricted use

> **Strong warning:** Do **not** run `npm run db:platform:seed` or `npm run db:seed -w platform` against a verified, shared, staging-with-data, or production database. The seed can reintroduce `demo_` records, overwrites demo-user role/verification/2FA flags, and performs unscoped `deleteMany({})` operations on `Testimonial`, `Client`, `Partner`, and `FAQ`. A production guard exists but can be overridden with `ALLOW_DEMO_SEED=true`; do not use that override. Use seed only on a disposable local development database that you can discard.

For a disposable local database only:

```bash
npm run db:platform:seed
```

For verified data, skip seeding and create the initial accounts through the application and authorised administrative actions.

`npm run db:reset -w platform` is destructive and is likewise restricted to disposable local databases.

---

## 7. Run the platform

Start the development server from the repository root:

```bash
npm run dev:platform
```

Or from `apps/platform`:

```bash
npm run dev
```

Open `http://localhost:3000`. No public URL is configured; do not describe the application as online or cloud-deployed.

### 7.1 Typical first-run sequence

```text
Terminal 1: npm run dev:db -w platform
Terminal 2: npm run db:platform:generate
            npm run db:platform:migrate
            npm run dev:platform
Browser:    http://localhost:3000
```

If demo accounts exist in development, login pages may show a demo-credential panel. Its values are deliberately omitted from this guide; obtain local access from the project supervisor or create a customer account through `/auth/customer/register`.

---

## 8. Verification commands

These are the scripts available in the working tree. They are **recommended for a later verification phase** and were **not executed** while producing this guide.

| Check | Command from repository root | Notes |
|---|---|---|
| i18n parity | `npm run check:i18n -w platform` | Source-only |
| Typecheck | `npm run typecheck -w platform` | Source-only |
| Lint | `npm run lint -w platform` | Source-only |
| Unit tests | `npm run test:unit -w platform` | Vitest |
| Browser smoke tests | `npm run test:e2e -w platform` | Requires a running server; no direct DB access per baseline |
| Platform build | `npm run build -w platform` | Production build was `Unverified` in the baseline |
| Prisma Studio | `npm run db:studio -w platform` | Opens DB browser |
| Security/source checks | `npm run test:roles -w platform`, `npm run test:super-admin-phase2 -w platform` | Confirm scope before running |
| DB-touching checks | `npm run test:tenant -w platform`, `npm run test:user-control -w platform`, `npm run test:concurrency -w platform` | Use only in an isolated environment with explicit approval |

Do not use root `npm run build` as evidence that the platform builds; it targets the legacy backend and web applications. The current CI workflow does not build or test the platform.

---

## 9. Production build and cloud posture

A production build command exists:

```bash
npm run build -w platform
npm run start -w platform
```

However, the baseline classification is:

| Area | Status |
|---|---|
| Platform production build | `Unverified` — command exists; not run in the baseline |
| Platform Dockerfile / compose service | `Missing` |
| `vercel.json`, `netlify.toml`, `fly.toml`, `render.yaml`, `railway.json` | `Missing` |
| Domain, HTTPS termination, public URL | Not evidenced |
| Managed PostgreSQL | Proposed only; local embedded DB is the evidenced setup |
| Object storage for avatars | Not configured; local filesystem storage is not multi-instance safe |
| Shared rate-limit store | Interface exists; production store not installed |
| Background job queue | `Missing` |
| Health endpoints (`/api/health`, `/api/readyz`, `/api/livez`) | `Missing`; `/status` is configuration readiness only |
| Backup, monitoring, alerting policy | Not defined |
| Overall cloud gate | `PARTIAL / NO-GO` |

A PaaS or IaaS deployment strategy is **proposed** in the academic audit: a Next.js-capable host, managed PostgreSQL via `DATABASE_URL`, TLS, environment-injected secrets, object storage, shared rate limiting, centralised logs, and backups. None of this is configured or deployed in the current working tree. Deployment, DNS, cloud-resource creation, production migration, and secret injection require separate explicit approval.

---

## 10. Troubleshooting and operational notes

| Symptom | Likely cause / action |
|---|---|
| Prisma cannot connect | Start the platform embedded DB, then confirm `DATABASE_URL` points to that local endpoint. |
| Wrong database is being used | Check whether the command was scoped to `platform`; root DB scripts without `db:platform:` target the legacy backend. |
| Password reset unavailable | `PASSWORD_RESET_WEBHOOK_URL` is unset; production intentionally fails closed. |
| AI shows “Not configured” | `OPENROUTER_API_KEY` is unset or the server was not restarted after editing `.env`. |
| Upload controls hidden | `UPLOADTHING_TOKEN` is unset. |
| Demo records visible | Seeded `demo_` records remain; do not treat them as verified data and do not seed a verified DB to replace them. |
| Avatar storage concerns on multiple instances | Current storage is local filesystem under the platform `.data` area; shared object storage is a proposed future change. |
| Client IP / rate-limit grouping looks shared | `TRUSTED_PROXIES` is empty by default, so forwarded headers are not trusted and requests use an unknown bucket. |
| `/status` shows no monitoring | Monitoring webhook is unconfigured; the page reports configuration, not live uptime. |

Keep all pre-existing working-tree changes intact. Do not run destructive Git commands, do not stage or deploy changes, and do not claim production readiness unless every operational and security gate is independently verified.
