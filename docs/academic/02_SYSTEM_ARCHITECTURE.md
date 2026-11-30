# ShadTech — System Architecture

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Baseline:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29)  
**Source of truth:** current working-tree code under `apps/platform`; legacy `backend` and `apps/web` are historical evidence only.  
**Document status:** descriptive architecture of the current working tree, **not** a deployment record.

---

## 0. Evidence rules and status legend

Every component in this document carries exactly one of three status labels:

| Label | Meaning | Interpretation |
|---|---|---|
| **EXISTING** | The component is present in the working tree and is part of the active request path. | Implemented and evidenced by a named path. |
| **PARTIAL** | The component exists but is incomplete, guarded by a narrow precondition, or not safe for multi-instance/cloud operation. | Implemented with a documented limitation. |
| **PROPOSED** | An architectural option discussed for analysis only; no file, resource, or deployment exists. | Not implemented. Do not read as deployed. |

Additional rules used throughout:

- No secret value is reproduced; only environment-variable **names** appear.
- No production URL, DNS record, cloud resource, container image, or public endpoint is claimed.
- Counts (routes, models, call sites) come from the Phase 0 baseline and are not re-derived here by executing builds or tests.
- Diagrams are **logical** views of code structure. Solid arrows denote real call/data flow in the current code; dashed arrows denote **PROPOSED** flows that do not yet exist.

---

## 1. Active platform vs. legacy boundary

The repository contains three stacks, but only one is the product under study. Confusing them produces an inaccurate architecture, because each stack has its own package manifest, database schema, and runtime entry point.

| Boundary | Path | Role | Status |
|---|---|---|---|
| Active SaaS product | `apps/platform` | Next.js 16.4.6 App Router application; all architecture sections below describe this tree. | **EXISTING** |
| Legacy API | `backend` | NestJS service with its own Prisma schema, seed, and `backend/Dockerfile`. Not called by the platform's active request path. | **EXISTING** (legacy, out of scope) |
| Legacy web client | `apps/web` | Vite + React application. Not the platform UI. | **EXISTING** (legacy, out of scope) |
| Root orchestration | root `package.json`, `docker-compose.yml` | Root `build` targets backend + web; root Compose defines `postgres`, `api`, `web` for the legacy stack. It does **not** define the platform. | **EXISTING** (legacy-oriented) |
| Platform orchestration | `apps/platform/package.json` scripts `dev`, `build`, `start`; root `dev:platform`, `db:platform:*` helpers | The only supported platform run path. | **EXISTING** |

```mermaid
flowchart TB
    subgraph ACTIVE["ACTIVE PRODUCT — apps/platform — EXISTING"]
      APP["apps/platform/app<br/>App Router pages and layouts"]
      PROXY["apps/platform/proxy.ts<br/>cookie-presence redirect + CSP nonce"]
      LIB["apps/platform/lib/*<br/>auth, session, permissions, tenant-access, db"]
      ACT["apps/platform/actions/*<br/>Server Actions"]
      API["apps/platform/app/api/*<br/>Route Handlers"]
    end

    subgraph LEGACY["LEGACY / PARALLEL — NOT SOURCE OF TRUTH"]
      BE["backend<br/>NestJS API + own Prisma schema"]
      WEB["apps/web<br/>Vite + React client"]
      COMPOSE["root docker-compose.yml<br/>postgres + api + web (legacy only)"]
    end

    subgraph EXT["EXTERNAL SERVICES"]
      OR["OpenRouter API"]
      UT["UploadThing"]
      HOOK["Password-reset webhook"]
    end

    BROWSER["Browser / client"] --> PROXY
    PROXY --> APP
    APP --> ACT
    APP --> API
    ACT --> LIB
    API --> LIB
    LIB --> OR
    LIB --> UT
    LIB --> HOOK

    COMPOSE -.-> BE
    COMPOSE -.-> WEB

    classDef proposed stroke-dasharray: 5 5;
```

**Boundary statement.** The legacy `backend` and `apps/web` trees, and the root Compose file, are preserved as user state and are not treated as components of the ShadTech platform architecture. The legacy `backend/Dockerfile` is the only Dockerfile in the repository; there is **no** platform Dockerfile. Consequently, any discussion of containers in later sections is explicitly **PROPOSED**.

---

## 2. System architecture

The platform is a single Next.js application that combines a server-rendered React frontend, server-side mutation logic (Server Actions), a small set of HTTP Route Handlers, a shared library layer, and one PostgreSQL database accessed through Prisma. There is no separate application server process for the platform, no message queue, and no deployed edge or cloud layer.

```mermaid
flowchart TB
    C["Client browser<br/>EN/AR, RTL support"] --> P["proxy.ts<br/>EXISTING (partial):<br/>cookie presence + 307 redirect,<br/>per-request CSP nonce"]

    P --> R["apps/platform/app<br/>Server Components, layouts, pages<br/>EXISTING"]

    R --> A["actions/<br/>41 files, ~112 exported actions<br/>Zod validation + revalidatePath<br/>EXISTING"]
    R --> H["app/api/<br/>5 route files, 8 handlers<br/>EXISTING"]

    A --> S["lib/session.ts<br/>getSession + guards<br/>EXISTING"]
    H --> S
    A --> PERM["lib/permissions.ts<br/>roles, 14 permissions, overrides<br/>EXISTING"]
    H --> PERM
    A --> TEN["lib/tenant-access.ts<br/>customer-account ownership predicates<br/>EXISTING (partial)"]

    S --> AUTH["lib/auth.ts<br/>Better Auth + Prisma adapter<br/>EXISTING (partial)"]
    AUTH --> DB["lib/db.ts<br/>PrismaClient singleton<br/>EXISTING"]

    PERM --> DB
    TEN --> DB
    A --> DB
    H --> DB

    DB --> PG[("PostgreSQL via DATABASE_URL<br/>dev: local embedded cluster<br/>EXISTING (dev only)")]
    DB -.-> MPG[("PROPOSED: managed PostgreSQL<br/>no deployment, no pooling config")]

    H --> OR["OpenRouter<br/>EXISTING integration"]
    H --> UT["UploadThing route<br/>EXISTING (partial)"]
    H --> LS[("Local filesystem<br/>.data/avatars<br/>EXISTING, not multi-instance safe")]
    AUTH --> WH["Password-reset webhook<br/>EXISTING (partial)"]
    AUTH -.-> RATELIMIT[("PROPOSED: shared rate-limit store<br/>interface only, not installed")]

    OBS["instrumentation.ts<br/>startup + request error logs<br/>EXISTING (console only)"] -.-> SINK[("PROPOSED: external log/metric sink")]
```

### 2.1 Component inventory

| # | Component | Path | Status | Architectural role |
|---:|---|---|---|---|
| 1 | Edge/request shim | `apps/platform/proxy.ts` | **PARTIAL** | Cookie-presence redirect and CSP nonce only; not an authorization authority. |
| 2 | UI/pages | `apps/platform/app` (172 pages, 6 layouts) | **EXISTING** | Server Components, four workspaces + public/auth areas. |
| 3 | Mutations | `apps/platform/actions` | **EXISTING** | Zod-validated Server Actions calling Prisma and `revalidatePath`. |
| 4 | HTTP handlers | `apps/platform/app/api` | **EXISTING** | Auth catch-all, AI chat, avatar read/upload, UploadThing. |
| 5 | Session boundary | `apps/platform/lib/session.ts` | **EXISTING** | Resolves Better Auth session, then re-reads authoritative user row. |
| 6 | Authorization policy | `apps/platform/lib/permissions.ts` | **EXISTING** | Five roles, fourteen permissions, role-bound permission set. |
| 7 | Record ownership | `apps/platform/lib/tenant-access.ts` | **PARTIAL** | Customer-account ownership only; no organization tenant key. |
| 8 | Identity provider config | `apps/platform/lib/auth.ts` | **PARTIAL** | Better Auth with Prisma adapter; no explicit `trustedOrigins`. |
| 9 | Data access | `apps/platform/lib/db.ts` | **EXISTING** | Single PrismaClient; no explicit pool sizing or `directUrl`. |
| 10 | Schema | `apps/platform/prisma/schema.prisma` | **PARTIAL** | PostgreSQL provider, 63 models; uncommitted schema/migrations with observed drift. |
| 11 | Observability | `apps/platform/instrumentation.ts` | **PARTIAL** | Structured console logs; no external sink, metrics, or tracing. |
| 12 | File storage | `apps/platform/lib/avatar-store.ts` | **PARTIAL** | Local `.data/avatars` plus allow-listed remote avatar proxying. |
| 13 | AI gateway | `apps/platform/app/api/ai/chat/route.ts` | **PARTIAL** | OpenRouter proxy, cache, DB-backed limits; no request byte cap. |
| 14 | Rate limiting | `apps/platform/lib/rate-limit.ts` | **PARTIAL** | Bounded in-memory fallback; shared-store interface not installed. |
| 15 | Managed DB / DNS / public URL | — (no files) | **PROPOSED** | Analysis option only; nothing deployed. |

The system is therefore **logically layered but physically single-process** in the working tree. The distinction matters: a layered diagram does not imply independently scalable tiers, and no tier has been deployed.

---

## 3. Frontend architecture

### 3.1 Structure

`apps/platform/app` is the App Router root. `app/layout.tsx` is `force-dynamic`, reads the locale cookie, sets `lang`/`dir`, consumes the `x-nonce` header injected by `proxy.ts`, and wraps children in `ThemeProvider`, `LanguageProvider`, `Toaster`, and `ServiceWorkerRegistrar`. Six layouts exist: the root layout plus `/auth`, `/dashboard`, `/support`, `/admin`, and `/super-admin` workspaces. The four workspace layouts render a shared `DashboardShell` populated by `lib/workspace.ts`.

```mermaid
flowchart TD
    ROOT["app/layout.tsx<br/>EXISTING: locale cookie, dir,<br/>CSP nonce, providers, PWA registrar"]
    ROOT --> AUTHL["app/auth/layout.tsx<br/>EXISTING"]
    ROOT --> DASHL["app/dashboard/layout.tsx<br/>EXISTING: requireCustomerProfile()"]
    ROOT --> SUPL["app/support/layout.tsx<br/>EXISTING: requirePermission support.access"]
    ROOT --> ADML["app/admin/layout.tsx<br/>EXISTING: requirePermission admin.access"]
    ROOT --> SAL["app/super-admin/layout.tsx<br/>EXISTING: requireControlCenterAccess()"]

    DASHL --> SHELL["components/layout/dashboard-shell<br/>EXISTING"]
    SUPL --> SHELL
    ADML --> SHELL
    SAL --> SHELL

    SHELL --> NAV["lib/navigation.ts + lib/workspace.ts<br/>EXISTING: role-aware menus and shell data"]
    PAGES["components/** (106 .tsx files)<br/>EXISTING, some partial"] --> ROOT

    UI["i18n/en.json + i18n/ar.json<br/>lib/dictionaries.ts<br/>EXISTING"] --> ROOT
    CLIENT["Client components<br/>forms, chat widget, theme, toasts"] --> ACT["actions/ (Server Actions)"]
    CLIENT --> API["app/api/ (fetch)"]
```

### 3.2 Frontend characteristics

| Aspect | Evidence | Status |
|---|---|---|
| Rendering model | `export const dynamic = "force-dynamic"` in `app/layout.tsx`; Server Components in workspace layouts. | **EXISTING** |
| Styling | Tailwind CSS 4.3.3, CSS-first configuration, Turbopack CSS loader in `next.config.ts`. | **EXISTING** |
| Internationalization | Custom dictionaries `en.json` / `ar.json`, locale cookie, RTL direction; `next-intl` is installed but not the active mechanism. | **EXISTING** (partial: unused dependency) |
| Security headers | `next.config.ts` sets `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, and production-only HSTS; `proxy.ts` sets nonce-based CSP. | **PARTIAL** (production behavior unverified in baseline) |
| Navigation/menus | `lib/navigation.ts`, `lib/workspace.ts`, `dashboardForRole()` in `lib/permissions.ts`. | **EXISTING** |
| Honest placeholders | 16 unique routes render `UnavailablePage`; 33 pages show `DemoNotice`, 11 show `DemoBadge`. | **EXISTING** (partial functionality) |
| Client-server boundary | Server Actions for mutations; Route Handlers for auth, AI, avatars, uploads. | **EXISTING** |

**Frontend conclusion.** The frontend is a real, server-rendered Next.js UI (**EXISTING**), but with partial modules, demo data markers, and no deployed public origin. It is not a static SPA build, and it is not served by `apps/web`.

---

## 4. Backend architecture

The "backend" of the active product is implemented inside the Next.js process: Server Actions plus five Route Handler files. There is no standalone API service for the platform (the NestJS `backend` tree is legacy and separate).

```mermaid
flowchart LR
    subgraph IN["SERVER SIDE — apps/platform — EXISTING"]
      SA["actions/*.ts<br/>'use server'<br/>Zod input validation"]
      RH["app/api/*/route.ts<br/>GET/POST handlers"]
      GUARD["lib/session.ts<br/>requireAuth / requireRole /<br/>requirePermission / requireSuperAdmin"]
      POLICY["lib/permissions.ts + lib/tenant-access.ts"]
      DBX["lib/db.ts → PrismaClient"]
      RL["lib/rate-limit.ts<br/>in-memory fallback<br/>PARTIAL"]
      AUDIT["lib/audit.ts + prisma.auditLog<br/>EXISTING (partial)"]
      LOG["instrumentation.ts<br/>console structured logs<br/>PARTIAL"]
    end

    SA --> GUARD
    RH --> GUARD
    GUARD --> POLICY
    SA --> DBX
    RH --> DBX
    SA --> RL
    RH --> RL
    SA --> AUDIT
    SA --> LOG
    RH --> LOG
    DBX --> PG[("PostgreSQL")]
    RL -.-> SHARED[("PROPOSED shared store<br/>not installed")]
```

### 4.1 Backend characteristics

- **Server Actions** (`actions/`, 41 files, ~112 exports) validate input with Zod, resolve a session, call Prisma, write audit/activity records, and call `revalidatePath`. Example: `actions/tickets.ts` creates a ticket, an activity log entry, and notifications only after the ticket row exists. **EXISTING**.
- **Route Handlers** (`app/api/`): `auth/[...all]/route.ts` delegates to `toNextJsHandler(auth)`; `ai/chat/route.ts` implements the AI gateway; `profile/avatar/route.ts` and `profile/avatar/upload/route.ts` implement local/remote avatar handling; `uploadthing/[[...slug]]/route.ts` exposes the UploadThing router. **EXISTING**.
- **Shared services**: `lib/notifications.ts`, `lib/audit.ts`, `lib/dictionaries.ts`, `lib/server-i18n.ts`, `lib/request-id.ts`, `lib/db-retry.ts`. **EXISTING** (partial where noted in the baseline).
- **Stateful limitations**: the generic limiter uses a bounded in-process `Map` (`lib/rate-limit.ts`); avatar binaries live on the local filesystem (`lib/avatar-store.ts`); there is no job queue. **PARTIAL**.
- **No operational endpoints**: no `/api/health`, `/api/readyz`, or `/api/livez`; `/status` is a configuration-readiness UI. **PROPOSED** for a deployed system.

---

## 5. Authentication architecture

Authentication is Better Auth 1.7.25 with a Prisma adapter over PostgreSQL. The critical design fact is the **two-layer gate**: `proxy.ts` performs only a cookie-presence redirect, while `lib/session.ts` and the layouts/actions perform the authoritative check.

```mermaid
sequenceDiagram
    participant B as Browser
    participant P as proxy.ts (PARTIAL)
    participant L as Portal layout / action
    participant S as lib/session.ts (EXISTING)
    participant A as lib/auth.ts (PARTIAL)
    participant D as lib/db.ts + PostgreSQL

    B->>P: GET /dashboard
    P->>P: hasSessionCookie(name only)
    alt no session cookie
        P-->>B: 307 redirect to /auth/customer/login
    else cookie present
        P-->>L: NextResponse.next() + nonce CSP
        L->>S: requireCustomerProfile() / requirePermission()
        S->>A: auth.api.getSession(headers)
        A->>D: read session + user via Prisma adapter
        D-->>A: session row
        A-->>S: session (cookie role snapshot)
        S->>D: re-read role, status, granted/revoked (cache per request)
        D-->>S: authoritative account row
        alt inactive or missing
            S-->>B: redirect to login
        else active
            S-->>L: session with authoritative fields
        end
    end
```

### 5.1 Authentication controls

| Control | Evidence | Status |
|---|---|---|
| Email/password policy | `lib/auth.ts`: 8–128 characters, `autoSignIn`, `revokeSessionsOnPasswordReset`. | **EXISTING** |
| DB-backed sessions | 7-day expiry (`expiresIn`), 1-day refresh (`updateAge`). | **EXISTING** |
| Cookie attributes | `shadtech` prefix, `httpOnly`, `sameSite: lax`, `secure` only when `NODE_ENV=production`. | **EXISTING** (partial: production unverified) |
| 2FA | `twoFactor({ issuer: "ShadTech" })` plugin. | **EXISTING** |
| Rate rules | Global 100/60s; sign-in and sign-up 5/60s; reset and verification 3/3600s. | **EXISTING** (partial: no shared store) |
| Password reset delivery | `PASSWORD_RESET_WEBHOOK_URL` + optional `PASSWORD_RESET_WEBHOOK_TOKEN`; production fails closed if absent. | **EXISTING** |
| Suspended-user gate | `session.create.before` returns `false` for non-ACTIVE users; `getSession()` also checks status. | **EXISTING** |
| Audit hooks | `after` middleware writes `AuditLog` for sign-in/out, reset, revoke, 2FA; API errors audited. | **EXISTING** (partial: audit write failures are swallowed) |
| Client IP resolution | `TRUSTED_PROXIES` (env name only) feeds `lib/client-ip.ts`; empty means no trust of forwarded headers. | **EXISTING** (partial when unset: shared unknown bucket) |
| Explicit `trustedOrigins` | **Absent** from `lib/auth.ts`. | **PROPOSED** (gap to be decided) |
| Cookie-presence proxy | `proxy.ts` checks only `shadtech.session_token` / `__Secure-shadtech.session_token`; it does not verify validity or role. | **PARTIAL** by design; layout guards are authoritative |

**Authentication conclusion.** Authentication is **implemented** in code (**EXISTING**), with the explicit residual gap that Better Auth has no configured `trustedOrigins` (**PROPOSED** remediation) and that the proxy is a UX fast-path, not a security boundary (**PARTIAL**).

---

## 6. Authorization architecture

Authorization is policy-based at three levels: role/permission evaluation in `lib/permissions.ts`, authoritative session data in `lib/session.ts`, and record-ownership predicates in `lib/tenant-access.ts`. Portal layouts call guards; Server Actions call guards again.

```mermaid
flowchart TD
    S["getSession() — lib/session.ts<br/>authoritative role + status + overrides"] --> R["requireRole() / requirePermission() /<br/>requireSuperAdmin() / requireAuth()"]
    S --> E["effectivePermissions() — lib/permissions.ts"]
    E --> B["base = permissionsByRole[role]"]
    E --> G["+ grantedPermissions (validated, non-role-bound)"]
    E --> V["- revokedPermissions (validated, non-role-bound)"]
    RB["roleBoundPermissions:<br/>superAdmin.access, tenants.manage, users.manage<br/>cannot be overridden"] --> E

    R --> L["Layout guards (authoritative)<br/>app/*/layout.tsx"]
    R --> A["Server Action guards<br/>actions/*.ts"]

    S --> T["lib/tenant-access.ts<br/>ownsCustomerRecord / ownsUserRecord /<br/>canReadTicket / canManageTicket /<br/>customerRecordWhere"]
    T --> Q["Prisma where: { id, customerId }<br/>prevents id-swap"]

    L --> DEC["Allow / redirect('/forbidden') /<br/>redirect(login)"]
    A --> DEC
```

### 6.1 Policy facts

- Five roles: `SUPER_ADMIN`, `ADMIN`, `SUPPORT_AGENT`, `CONTENT_MANAGER`, `CUSTOMER`; fourteen permissions. **EXISTING**.
- `ADMIN` is explicitly excluded from `tenants.manage` and `superAdmin.access`; those plus `users.manage` are role-bound and cannot be granted through per-user overrides. **EXISTING**.
- `effectivePermissions()` and `hasPermission()` apply validated grants/revocations on top of role defaults; `getSession()` re-reads those arrays each request. **EXISTING**.
- `canSuspendSuperAdmin()` and `canModifySuperAdminTarget()` protect the last super admin and super-admin targets. **EXISTING**.
- `lib/tenant-access.ts` enforces **customer-account** isolation (`CustomerProfile.id` versus `customerId`) and user-keyed ownership for notifications/AI chats. **PARTIAL**.

### 6.2 Documented residual gaps

| Gap | Evidence | Status |
|---|---|---|
| `requireRole()` uses `hasRole()` only; per-user overrides are not applied. 34 call sites across 13 action files. | `lib/session.ts`, `actions/**` | **PARTIAL** |
| `/dashboard` requires `requireCustomerProfile()` while `/profile` requires only `requireAuth()`. | workspace layouts, `app/profile` | **PARTIAL** |
| `CONTENT_MANAGER` holds `admin.access` and maps to `/admin/blog`, but `canAccessLogin()` allows no login portal for it. | `lib/permissions.ts` | **PARTIAL** |
| `isTicketStaff()` is role-based and does not apply permission overrides. | `lib/tenant-access.ts` | **PARTIAL** |
| No organization-level tenant key: `tenantId` occurrences = 0; `organizationId` appears 7 times, confined to `OrganizationMembership`, `Location`, `Department` and their relation/index lines. | `prisma/schema.prisma` | **PARTIAL** (business-level isolation absent) |
| Explicit Better Auth `trustedOrigins`. | `lib/auth.ts` | **PROPOSED** |

**Authorization conclusion.** The policy engine is **EXISTING**; its enforcement boundary is **PARTIAL** because several action call sites and predicates remain role-only, and the data model cannot express organization tenancy. Adding an org tenant key is **PROPOSED** and requires a decision plus migration design, not an ad hoc change.

---

## 7. Database architecture

```mermaid
flowchart TB
    SCHEMA["apps/platform/prisma/schema.prisma<br/>provider = postgresql<br/>DATABASE_URL (name only)<br/>PARTIAL: uncommitted, drift observed"]
    GEN["prisma-client-js generator<br/>EXISTING"]
    MIG["prisma/migrations/**<br/>10 SQL migration files<br/>EXISTING (partial: uncommitted)"]
    DB["lib/db.ts<br/>global PrismaClient singleton<br/>EXISTING"]
    APP["actions/ + app/api/ + lib/**<br/>EXISTING"]

    SCHEMA --> GEN
    SCHEMA --> MIG
    GEN --> DB
    MIG --> DEV[("Development PostgreSQL<br/>scripts/dev-db.ts<br/>embedded-postgres, .pgdata<br/>EXISTING (dev only)")]
    MIG -.-> MGD[("PROPOSED managed PostgreSQL<br/>compatible provider, not deployed")]
    DB --> DEV
    DB -.-> MGD
    APP --> DB
    SEED["prisma/seed.ts<br/>EXISTING (partial, guarded)<br/>ALLOW_DEMO_SEED can override"] -.-> DEV
    BK[("PROPOSED backup/restore<br/>absent in baseline")] -.-> MGD
```

### 7.1 Schema facts from the baseline

| Item | Value | Status |
|---|---:|---|
| Models | 63 | **EXISTING** |
| Enums | 15 | **EXISTING** |
| `@relation` occurrences | 76 | **EXISTING** |
| `onDelete` clauses | 58 (28 `CASCADE`, 29 `SET NULL`, 1 `RESTRICT`) | **EXISTING** |
| `@@index` declarations | 53 | **EXISTING** |
| `@@unique` declarations | 2 | **EXISTING** |
| Migration SQL files | 10 | **EXISTING** |
| `tenantId` fields | 0 | **PARTIAL** (no tenant key) |
| `organizationId` occurrences | 7, limited to three models and their relation/index lines | **PARTIAL** |
| Leading-index gaps | 21 relation scalar fields across 17 models | **PARTIAL** |
| Schema/migrations in Git | uncommitted user work | **PARTIAL** (preserve; do not apply blindly) |

### 7.2 Database design observations

- `Account` has `@@unique([providerId, accountId])`; `Subscription.planId → SubscriptionPlan.id` is the only `Restrict` relation. **EXISTING**.
- Business numbers (ticket, invoice, contract, quotation, asset tag) are globally unique, not tenant-scoped. **PARTIAL**.
- Cascades from `User` and `CustomerProfile` can remove business/financial records; several actor/uploader fields are plain scalars without foreign keys. **PARTIAL**.
- Migration `20261127114654_user_account_controls` creates nullable `TEXT[] DEFAULT ARRAY[]::TEXT[]` permission arrays while the schema declares non-nullable `String[] @default([])` — a schema/migration drift to resolve deliberately. **PARTIAL**.
- The seed has a production guard but `ALLOW_DEMO_SEED=true` can override it, and some `deleteMany({})` calls are unscoped. **PARTIAL**; never run against a verified or production database.
- Prisma uses a singleton in `lib/db.ts`; no explicit connection pool sizing or `directUrl` was found. **EXISTING** (singleton) / **PROPOSED** (pooling strategy for deployment).

**Database conclusion.** The database layer is **EXISTING** and detailed, but its tenancy and drift characteristics make it **PARTIAL** as a multi-tenant cloud data layer. Managed PostgreSQL is a compatible **PROPOSED** target, not a deployed service.

---

## 8. AI integration architecture

The AI feature is an application-owned gateway at `apps/platform/app/api/ai/chat/route.ts`. The browser never receives the provider key; the server holds it in `OPENROUTER_API_KEY` (name only) and calls `https://openrouter.ai/api/v1/chat/completions` with `fetch`.

```mermaid
sequenceDiagram
    participant C as Chat widget (client)
    participant R as app/api/ai/chat/route.ts (PARTIAL)
    participant S as lib/session.ts (EXISTING)
    participant D as Prisma + PostgreSQL
    participant O as OpenRouter (EXTERNAL)

    C->>R: POST { messages, conversationId? }
    R->>S: getSession()
    S-->>R: session or null (guest)
    alt guest
        R->>D: aIRateLimit.upsert (salted IP hash, 8/60s)
        R->>D: systemSetting public_ai_enabled (fails open)
    else signed-in
        R->>D: count aIMessage in last 60s (20/60s)
        R->>D: verify aIConversation ownership by userId
    end
    R->>R: normalise + hash question (skip sensitive data)
    R->>D: aICachedAnswer lookup (30-day TTL)
    alt cache hit
        D-->>R: cached answer
    else cache miss
        R->>O: fetch with Bearer key, 15s timeout, max_tokens 800
        O-->>R: completion text
        R->>R: toPlainText()
        R->>D: aICachedAnswer.upsert
    end
    R->>D: aIConversation + aIMessage rows (signed-in only)
    R-->>C: { reply, cached, conversationId } (+ request id header)
```

### 8.1 AI architecture facts

| Aspect | Evidence | Status |
|---|---|---|
| Provider call | `fetch` to OpenRouter with `Authorization: Bearer ...`, `HTTP-Referer` from `NEXT_PUBLIC_APP_URL`, `X-Title: ShadTech`. | **EXISTING** |
| Model resolution | `OPENROUTER_MODEL` env first, then validated `SystemSetting.openrouter_model`, then `openai/gpt-4o-mini`. | **EXISTING** |
| Guest vs. signed-in limits | 8/60s via `AIRateLimit` upsert on salted IP hash; 20/60s via `AIMessage` count keyed by user. | **PARTIAL** (DB tables exist; no generic shared store) |
| Prompt hardening | System prompt forbids claiming repairs/access and requesting credentials; guest addendum denies account knowledge; plain-text normalization. | **EXISTING** |
| Input constraints | Last 6 (guest) / 12 (user) messages, 4,000 characters each; no explicit request byte cap. | **PARTIAL** |
| Caching | NFKC-normalized, Arabic-folded hash; questions with emails/URLs/7+ digits are never persisted; 30-day TTL. | **EXISTING** |
| Failure posture | Upstream errors → 502; missing key → 503; absent `public_ai_enabled` setting keeps public assistant enabled. | **PARTIAL** (fails open by design) |
| History | `lib/ai-history.ts` read paths plus `GET` handler; ownership checked via `userId`. | **EXISTING** |
| Logging | `instrumentation.ts` and `logServerError()` emit structured console JSON without bodies/secrets. | **PARTIAL** (no external sink) |

**AI conclusion.** AI integration is **EXISTING** as code and data model, but **PARTIAL** as a production-grade service because of the missing byte cap, fail-open public toggle, and absence of an external observability sink. Provider access is an external dependency, not an owned cloud resource.

---

## 9. External services and integrations

`lib/integrations.ts` derives a readiness flag for each integration solely from the **presence** of environment-variable names. Presence is not evidence of a working contract, credentials, or deployment.

```mermaid
flowchart LR
    subgraph CFG["lib/integrations.ts — EXISTING (readiness flags only)"]
      F1["openRouter ← OPENROUTER_API_KEY"]
      F2["email ← PASSWORD_RESET_WEBHOOK_URL"]
      F3["payments ← PAYMENT_WEBHOOK_SECRET"]
      F4["whatsapp ← WHATSAPP_API_TOKEN + WHATSAPP_PHONE_ID"]
      F5["rmm ← RMM_API_URL + RMM_API_TOKEN"]
      F6["monitoring ← MONITORING_WEBHOOK_URL"]
      F7["sms ← SMS_API_KEY"]
      F8["fileStorage ← UPLOADTHING_TOKEN"]
    end

    F1 --> OR["OpenRouter chat completions<br/>EXISTING"]
    F2 --> WH["Reset-delivery webhook<br/>EXISTING (partial)"]
    F8 --> UT["UploadThing router<br/>app/api/uploadthing/[[...slug]]/route.ts<br/>EXISTING (partial)"]
    UT --> LS[("Local avatar path<br/>lib/avatar-store.ts<br/>.data/avatars<br/>EXISTING")]
    F3 --> PAY[("PROPOSED real payment execution")]
    F4 --> WA[("PROPOSED WhatsApp delivery")]
    F5 --> RMM[("PROPOSED RMM integration")]
    F6 --> MON[("PROPOSED live monitoring feed")]
    F7 --> SMS[("PROPOSED SMS notifications")]
    LOG["instrumentation.ts console logs<br/>EXISTING"] -.-> EXTLOG[("PROPOSED log/metric sink")]
```

| Integration | Concrete path / env name | Status | Note |
|---|---|---|---|
| AI provider | `app/api/ai/chat/route.ts`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | **EXISTING** | Real `fetch` integration; no owned cloud resource. |
| Email/reset delivery | `lib/auth.ts`, `PASSWORD_RESET_WEBHOOK_URL`, `PASSWORD_RESET_WEBHOOK_TOKEN` | **PARTIAL** | Fails closed in production when absent. |
| Object/file upload | `lib/uploadthing.ts`, `lib/uploadthing-client.ts`, `app/api/uploadthing/[[...slug]]/route.ts`, `UPLOADTHING_TOKEN` | **PARTIAL** | Remote avatars supported alongside local storage. |
| Local file storage | `lib/avatar-store.ts`, `app/api/profile/avatar/upload/route.ts`, `app/api/profile/avatar/route.ts` | **PARTIAL** | `.data/avatars`; allow-listed remote hosts `utfs.io`, `*.ufs.sh`, `*.uploadthing.com`; not multi-instance safe. |
| Payments | `PAYMENT_WEBHOOK_SECRET`; `lib/integrations.ts` | **PROPOSED** | Plan CRUD and read-only billing views exist; no execution/refund action. |
| WhatsApp / SMS / RMM / monitoring | `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_ID`, `SMS_API_KEY`, `RMM_API_URL`, `RMM_API_TOKEN`, `MONITORING_WEBHOOK_URL` | **PROPOSED** | Environment-name presence only; no delivery implementation evidenced. |
| Application security logging | `proxy.ts`, `next.config.ts`, `instrumentation.ts` | **PARTIAL** | CSP nonce and static headers exist; HSTS production-only; no external telemetry. |

---

## 10. Explicit non-claims and deployment boundary

The following statements are mandatory when reading or presenting this architecture:

1. **No deployment exists.** There is no platform Dockerfile, no platform Compose service, no `vercel.json` / `netlify.toml` / `fly.toml` / `render.yaml` / `railway.json`, and no public URL. All cloud layers in the diagrams are **PROPOSED**.
2. **The proxy is not an authorization boundary.** `apps/platform/proxy.ts` checks cookie **presence** only; `lib/session.ts` plus workspace layout guards and action guards are authoritative.
3. **No explicit `trustedOrigins`** is configured in `lib/auth.ts`.
4. **No organization tenant key** exists on business records: `tenantId` count is 0 and `organizationId` is confined to three models. Isolation is customer-account based.
5. **No shared rate-limit store is installed.** `lib/rate-limit.ts` exposes a `RateLimitStore` interface but uses a bounded in-memory `Map` fallback. AI-specific limits use Prisma tables, which is a separate mechanism.
6. **File storage is local.** `lib/avatar-store.ts` writes to `.data/avatars`; this is not safe for multiple instances or ephemeral filesystems.
7. **No backup/restore policy and no external monitoring sink** were found. `instrumentation.ts` emits console JSON only; `/status` is configuration readiness, not live telemetry.
8. **No background job queue** exists.
9. **The root `docker-compose.yml` and `backend/Dockerfile` belong to the legacy stack** and must not be presented as platform deployment artifacts.
10. **Uncommitted schema/migrations, five deleted tracked files, and other working-tree changes are preserved user state**; this document changes none of them.

---

## 11. Consolidated component status index

| Component | Path | Status |
|---|---|---|
| Request shim / CSP | `apps/platform/proxy.ts` | **PARTIAL** |
| App Router pages and layouts | `apps/platform/app` | **EXISTING** |
| Root and workspace layouts | `apps/platform/app/layout.tsx`, `app/{auth,dashboard,support,admin,super-admin}/layout.tsx` | **EXISTING** |
| Server Actions | `apps/platform/actions/` | **EXISTING** |
| Route Handlers | `apps/platform/app/api/` | **EXISTING** |
| Auth configuration | `apps/platform/lib/auth.ts` | **PARTIAL** |
| Auth HTTP bridge | `apps/platform/app/api/auth/[...all]/route.ts` | **EXISTING** |
| Session resolution | `apps/platform/lib/session.ts` | **EXISTING** |
| Permission model | `apps/platform/lib/permissions.ts` | **EXISTING** |
| Ownership predicates | `apps/platform/lib/tenant-access.ts` | **PARTIAL** |
| Prisma client | `apps/platform/lib/db.ts` | **EXISTING** |
| Data schema | `apps/platform/prisma/schema.prisma` | **PARTIAL** |
| Migrations and seed | `apps/platform/prisma/migrations/`, `prisma/seed.ts` | **PARTIAL** |
| AI chat gateway | `apps/platform/app/api/ai/chat/route.ts` | **PARTIAL** |
| AI history helpers | `apps/platform/lib/ai-history.ts` | **EXISTING** |
| Local/remote avatar storage | `apps/platform/lib/avatar-store.ts`, `lib/avatar-url.ts` | **PARTIAL** |
| Upload router | `apps/platform/lib/uploadthing.ts`, `app/api/uploadthing/[[...slug]]/route.ts` | **PARTIAL** |
| Rate limiting | `apps/platform/lib/rate-limit.ts` | **PARTIAL** |
| Integration readiness flags | `apps/platform/lib/integrations.ts` | **PARTIAL** |
| Observability hook | `apps/platform/instrumentation.ts` | **PARTIAL** |
| Security headers | `apps/platform/next.config.ts` | **PARTIAL** |
| Dev database launcher | `apps/platform/scripts/dev-db.ts` | **EXISTING** (development only) |
| Legacy API / client / Compose | `backend`, `apps/web`, `docker-compose.yml` | **EXISTING** (legacy, excluded) |
| Managed DB, containers, DNS, public URL, backups, shared rate-limit store, external telemetry, org tenant key | — (no files) | **PROPOSED** |

**Final statement.** ShadTech's architecture is a substantial, working single-application codebase (**EXISTING** components) with several deliberately incomplete or environment-bound areas (**PARTIAL** components). The cloud/hosting layer is entirely **PROPOSED** and must be presented as such in academic work.
