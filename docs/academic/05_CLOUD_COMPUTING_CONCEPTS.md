# ShadTech — Cloud Computing Concepts

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Baseline:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29)  
**Source of truth:** current working-tree code under `apps/platform`. Legacy `backend` and `apps/web` are not evidence of platform cloud capability.  
**Important:** this document maps academic cloud concepts to the current codebase. It does **not** describe a deployed system.

---

## 0. How to read the status labels

| Label | Course terminology | Meaning in this document |
|---|---|---|
| **EXISTING** | implemented | The capability is present in code/data and exercised locally. |
| **PARTIAL** | partial | Code exists but the cloud property is incomplete, local-only, or unverified. |
| **PROPOSED** | proposed | An academic/design option only. No resource, manifest, image, DNS record, or URL exists. |

Evidence rules:

- Only environment-variable **names** are mentioned; no values are reproduced.
- No cloud provider account, resource, region, instance size, or price is assumed.
- Where a concept is **PROPOSED**, the ShadTech example is explicitly a *pattern that could be adopted*, not a system that exists.

---

## 1. Cloud computing architecture

### 1.1 Academic concept

Cloud computing architecture is commonly described as layered service models — infrastructure (IaaS), platform (PaaS), and software (SaaS) — delivered over a network with shared, elastic resources, self-service provisioning, measured usage, and provider-managed operations. A second axis is the deployment model: public, private, hybrid, or community cloud. Architectural analysis separates the **application's logical tiers** from the **physical hosting topology**; a layered application diagram does not by itself imply cloud deployment.

### 1.2 ShadTech example

The working tree contains the logical application layers: `apps/platform/app` (presentation), `apps/platform/actions` and `apps/platform/app/api` (server logic), `apps/platform/lib/db.ts` with `prisma/schema.prisma` (data), and external calls to OpenRouter and UploadThing. The only database runtime evidenced for development is a **local embedded PostgreSQL** started by `apps/platform/scripts/dev-db.ts` using the `embedded-postgres` dev dependency, storing its cluster in `.pgdata`. There is no platform Dockerfile, no Compose service, no provider manifest, and no public URL.

```mermaid
flowchart TB
    subgraph LOGICAL["LOGICAL APPLICATION LAYERS — EXISTING"]
      UI["Presentation: apps/platform/app"]
      LOGIC["Server logic: actions/ + app/api/ + lib/"]
      DATA["Data: lib/db.ts + prisma/schema.prisma"]
    end

    subgraph CURRENT["CURRENT RUNTIME TOPOLOGY — EXISTING / PARTIAL"]
      LOCAL["Local Node.js process<br/>next dev / next start"]
      EMBED[("Local embedded PostgreSQL<br/>scripts/dev-db.ts, .pgdata")]
      LOCALFILES[("Local filesystem .data/avatars<br/>lib/avatar-store.ts")]
    end

    subgraph PROPOSEDLAYERS["PROPOSED HOSTING PATTERNS — NOT DEPLOYED"]
      PAAS[("PaaS: platform-managed Node/Next runtime")]
      IAAS[("IaaS: self-managed VM + runtime + DB")]
      MDB[("Managed PostgreSQL + pooling + backups")]
      OBJ[("Object storage for avatars")]
      OBS[("External logs / metrics / alerts")]
    end

    UI --> LOGIC --> DATA
    DATA --> EMBED
    LOGIC --> LOCALFILES
    LOGIC -.-> PAAS
    DATA -.-> MDB
    LOCALFILES -.-> OBJ
    LOGIC -.-> OBS
    PAAS -.-> IAAS
```

**Status:** **PARTIAL** — partial. The logical architecture is implemented (**EXISTING** components), but the cloud architecture layer is **PROPOSED**: no hosting topology has been created for the platform.

---

## 2. Software as a Service (SaaS)

### 2.1 Academic concept

SaaS delivers a complete application as a network-accessed service. The provider owns deployment, operations, patching, and capacity; customers use the software through a browser or API without managing the underlying runtime or database. Multi-tenancy — shared infrastructure with isolated customer data — is typical but not automatic: an application can be SaaS-shaped without being multi-tenant.

### 2.2 ShadTech example

ShadTech's product intent is SaaS: a bilingual IT-services and support platform with role workspaces (`/dashboard`, `/support`, `/admin`, `/super-admin`), public lead forms, and per-user accounts. Authentication is provided by Better Auth in `apps/platform/lib/auth.ts`, and customer records are isolated by `CustomerProfile` ownership predicates in `apps/platform/lib/tenant-access.ts`. However, no organization-level tenant key exists on business records (`tenantId` count = 0; `organizationId` confined to `OrganizationMembership`, `Location`, and `Department`), and there is no public deployment through which a customer could subscribe. Plans exist as data (`SubscriptionPlan` CRUD), but real payment execution is absent.

**Status:** **PARTIAL** — partial. SaaS-shaped functionality is **EXISTING** in code; SaaS delivery (public multi-tenant service, subscription billing, organization isolation) is **PROPOSED**.

---

## 3. Platform as a Service (PaaS)

### 3.1 Academic concept

PaaS abstracts server provisioning and operating-system management. The developer supplies application code and configuration; the provider supplies the runtime, build pipeline, scaling, routing, and often managed add-ons. For a Next.js application, a typical PaaS pattern is: connect a source repository, let the platform run `next build`, inject environment-variable names as configuration, attach a managed PostgreSQL database, and expose an HTTPS endpoint.

### 3.2 ShadTech example — proposed pattern only

The platform already has the scripts a PaaS build would invoke: `apps/platform/package.json` defines `dev`, `build` (`next build`), and `start` (`next start`), while `next.config.ts` supplies security headers. A **PROPOSED** PaaS pattern would configure a provider to run those scripts with `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OPENROUTER_API_KEY`, and `UPLOADTHING_TOKEN` supplied as environment configuration. Nothing in the repository configures such a provider: there is no `vercel.json`, `netlify.toml`, `fly.toml`, `render.yaml`, or `railway.json`, and no deployment has been performed.

**Status:** **PROPOSED** — proposed. Build readiness is **EXISTING**; the PaaS hosting pattern is a design option only.

---

## 4. Infrastructure as a Service (IaaS)

### 4.1 Academic concept

IaaS provides virtualized compute, storage, and networking as a service. The consumer manages the guest OS, runtime, web server, patches, and most resilience decisions; the provider manages the physical hardware and hypervisor. IaaS offers maximum control at the cost of operational responsibility, and is often chosen when specific networking, compliance, or process requirements exist.

### 4.2 ShadTech example — proposed pattern only

A **PROPOSED** IaaS pattern for ShadTech would place the Next.js process on a virtual machine behind a reverse proxy, with a separately provisioned PostgreSQL instance and a shared object store for avatars. That pattern would make two current **PARTIAL** areas operable: `apps/platform/proxy.ts` would sit behind a correctly configured trusted proxy list (`TRUSTED_PROXIES`, name only), and `lib/avatar-store.ts` would be replaced or supplemented by object storage rather than `.data/avatars`. No VM image, platform Dockerfile, infrastructure manifest, or network configuration exists in the working tree. The only Dockerfile present is `backend/Dockerfile`, which belongs to the legacy NestJS stack and is not a platform artifact.

**Status:** **PROPOSED** — proposed. No infrastructure has been provisioned; the legacy Dockerfile must not be cited as platform IaaS evidence.

---

## 5. Deployment models

### 5.1 Academic concept

| Model | Definition | Typical trade-off |
|---|---|---|
| Public cloud | Resources owned by a provider and shared among tenants over the internet. | Elastic capacity and low upfront cost; shared responsibility for configuration. |
| Private cloud | Cloud-like infrastructure dedicated to one organization. | Greater control; higher operational cost. |
| Hybrid cloud | A combination of private and public environments with data/workload portability. | Flexibility; increased integration complexity. |
| Community cloud | Infrastructure shared by organizations with a common mission or compliance regime. | Shared governance; limited provider choice. |

### 5.2 ShadTech example

- **Local/private-development model — EXISTING (partial):** `scripts/dev-db.ts` starts an embedded PostgreSQL cluster in `.pgdata`; avatars are written to the local filesystem by `lib/avatar-store.ts`. This is local infrastructure, not a private cloud service.
- **Public cloud model — PROPOSED:** a PaaS or IaaS deployment with managed PostgreSQL and object storage is a candidate pattern, but no public URL, DNS, or provider resource exists.
- **Hybrid model — PROPOSED:** a design could keep sensitive support data in a controlled environment while using public AI and upload services. The current code already calls external OpenRouter and UploadThing endpoints, but that is external service use, not a hybrid deployment.
- **Community cloud — PROPOSED:** no community arrangement is evidenced or implied.

**Status:** **PARTIAL** — partial for the current local runtime (**EXISTING** components); public, hybrid, and community models are **PROPOSED**.

---

## 6. Scalability

### 6.1 Academic concept

Scalability is the ability to handle increased load without redesign. **Vertical scaling** adds capacity to one instance; **horizontal scaling** adds instances. Horizontal scaling requires stateless request handling, shared external state for sessions/caches/rate limits, and a database layer that can accept additional connections. Bottlenecks are usually stateful local resources, not the application code itself.

### 6.2 ShadTech example

Scalable **EXISTING** elements: sessions are stored in PostgreSQL via the Better Auth Prisma adapter (`lib/auth.ts`), so they are not tied to a single process's memory; the Prisma client is a singleton (`lib/db.ts`); AI guest and user limits are recorded in database tables by `app/api/ai/chat/route.ts`.

Scaling limitations, all **PARTIAL**:

- `lib/rate-limit.ts` defines a `RateLimitStore` interface but **no shared store is installed**; it falls back to a bounded in-process `Map` used by `actions/contact.ts` and `actions/public-forms.ts`.
- `lib/avatar-store.ts` writes to `.data/avatars`, so avatars are not shared across instances or safe on ephemeral filesystems.
- No explicit connection-pool sizing or `directUrl` was found; the baseline records Prisma singleton only.
- No background job queue exists, so notification and audit work occurs inline with requests.

**Status:** **PARTIAL** — partial. The stateless prerequisites are partly present (**EXISTING** database-backed sessions and AI limits); horizontal scaling patterns (shared rate-limit store, object storage, pooling, queue) are **PROPOSED**.

---

## 7. Availability

### 7.1 Academic concept

Availability is the proportion of time a service is usable, usually expressed as uptime percentage. It depends on redundancy, failure detection, failover, health checks, and graceful degradation. A single process with no health endpoint and no redundant state has availability bounded by that process and its host.

### 7.2 ShadTech example

**EXISTING** availability-adjacent behaviors: `lib/auth.ts` fails closed for password-reset delivery in production when the webhook is unconfigured; `app/api/ai/chat/route.ts` returns 502/503 instead of crashing when the provider or key is unavailable; `instrumentation.ts` is guarded so observability startup cannot prevent server start. These are graceful-degradation behaviors, not high availability.

**PROPOSED** requirements not present in the baseline: multiple application instances behind a load balancer, readiness/liveness endpoints (`/api/readyz`, `/api/livez` do not exist — `/status` is a configuration-readiness UI), shared session/rate-limit/avatar state, managed database failover, and alerting from an external monitoring sink. The `MONITORING_WEBHOOK_URL` name appears in `lib/integrations.ts` as a readiness flag only, not as a live telemetry feed.

**Status:** **PARTIAL** — partial. Degradation logic is **EXISTING**; cloud availability architecture is **PROPOSED**.

---

## 8. Reliability

### 8.1 Academic concept

Reliability is the probability that a system continues to behave correctly over time, including its ability to recover from faults. It is supported by validation, retries with backoff, transactional integrity, backups and tested restores, migrations with controlled drift, and observability that makes failures diagnosable. Reliability differs from availability: a system can be reachable yet return incorrect or corrupted results.

### 8.2 ShadTech example

**EXISTING / PARTIAL** reliability mechanisms: Zod validation in Server Actions (e.g. `actions/tickets.ts`), Prisma foreign keys and `onDelete` rules in `prisma/schema.prisma` (58 clauses), retry helpers such as `lib/db-retry.ts`, unique-violation retry for ticket numbers, per-request IDs via `lib/request-id.ts`, and structured error logging in `instrumentation.ts` and `app/api/ai/chat/route.ts`.

**PARTIAL** reliability risks recorded in the baseline: schema/migration drift in the permission arrays, 21 relation scalar fields without an obvious leading index, cascade paths from `User`/`CustomerProfile` into business records, unscoped seed deletions, and a production seed override via `ALLOW_DEMO_SEED`. **No production backup/restore policy was found**, and no external monitoring or tracing sink exists — logs are console-only.

**Status:** **PARTIAL** — partial. Code-level correctness measures are **EXISTING**; backup/restore, drift resolution, and external monitoring are **PROPOSED**.

---

## 9. Security

### 9.1 Academic concept

Cloud security follows a shared-responsibility model: the provider secures the physical infrastructure and managed-service baseline, while the customer secures identity, configuration, data, and application logic. Core practices include least privilege, defense in depth, encryption in transit and at rest, secure session handling, input validation, rate limiting, audit logging, and tenant isolation.

### 9.2 ShadTech example

| Control | Concrete ShadTech evidence | Status |
|---|---|---|
| Transport/response headers | `next.config.ts` (`nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, production-only HSTS); `proxy.ts` nonce-based CSP. | **EXISTING** (partial: production behavior unverified) |
| Identity and sessions | Better Auth in `lib/auth.ts`; 7-day DB sessions, 2FA, secure cookies in production; `lib/session.ts` re-reads authoritative role/status/overrides. | **EXISTING** |
| Least privilege / RBAC | Five roles and fourteen permissions in `lib/permissions.ts`; role-bound `superAdmin.access`, `tenants.manage`, `users.manage`; layout guards authoritative over the cookie-presence proxy. | **EXISTING** |
| Record isolation | `lib/tenant-access.ts` uses `{ id, customerId }` predicates; AI history ownership checked by `userId`. | **PARTIAL** |
| Rate limiting | Better Auth rules; AI DB-backed limits; generic `lib/rate-limit.ts` with in-memory fallback. | **PARTIAL** |
| Trusted origin configuration | No explicit `trustedOrigins` in `lib/auth.ts`; `TRUSTED_PROXIES` is name-only configuration. | **PARTIAL** / **PROPOSED** |
| Audit trail | `AuditLog` writes from auth hooks and actions; no external immutable sink. | **PARTIAL** |
| Tenant model | No organization tenant key on business records; `tenantId` = 0. | **PARTIAL** / **PROPOSED** |

Note the precise boundary: `apps/platform/proxy.ts` checks only for the presence of `shadtech.session_token` (or its `__Secure-` variant) and issues a `307` redirect. It does **not** validate a session or role, so it must not be described as an authentication or authorization control; the layouts and `lib/session.ts` are authoritative.

**Status:** **PARTIAL** — partial. Strong code-level controls are **EXISTING**; origin configuration, organization tenancy, shared rate limiting, and external audit/telemetry sinks are **PROPOSED**.

---

## 10. Cloud storage

### 10.1 Academic concept

Cloud storage provides durable, scalable, network-accessible object, block, or file storage with provider-managed replication and lifecycle controls. Object storage is the usual choice for user-uploaded files because it decouples binaries from application instances and supports independent retention and access policies.

### 10.2 ShadTech example

**EXISTING (partial):** `lib/avatar-store.ts` writes avatars to `.data/avatars` under `process.cwd()`, with strict filename sanitisation, image-signature validation, and path containment checks; `app/api/profile/avatar/upload/route.ts` caps uploads at 2 MB, and `app/api/profile/avatar/route.ts` serves them with `Cache-Control: private, no-store`. `lib/uploadthing.ts` supports a remote avatar path via UploadThing using `UPLOADTHING_TOKEN` (name only), and the read route allow-lists `utfs.io`, `*.ufs.sh`, and `*.uploadthing.com`.

**Limitation:** the primary local path is instance-local storage; it is not shared, replicated, or backed up, and it will not survive an ephemeral filesystem. This is why it is **PARTIAL** rather than implemented cloud storage.

**PROPOSED:** replace or supplement the local path with an object store behind a signed-URL or proxied-read boundary, with lifecycle and backup policies. No bucket, container, or object-store resource is evidenced.

**Status:** **PARTIAL** — partial. Local file handling is **EXISTING**; cloud object storage is **PROPOSED**.

---

## 11. Managed databases

### 11.1 Academic concept

A managed database is a provider-operated relational service that handles provisioning, patching, backups, failover, monitoring, and often connection pooling. The customer supplies schema, credentials, and access policy. Compatibility with a database engine (for example PostgreSQL) does not by itself constitute a deployment: connection strings, network access, pooling, backup policy, and migration execution must all be established.

### 11.2 ShadTech example

**EXISTING (partial):** `apps/platform/prisma/schema.prisma` declares `provider = "postgresql"` with `url = env("DATABASE_URL")`. That provider choice is **compatible with managed PostgreSQL offerings**, but no managed instance is deployed or evidenced. Development uses a **local embedded PostgreSQL** launched by `scripts/dev-db.ts` (`embedded-postgres`, `.pgdata`, default local port). Data access goes through the single PrismaClient in `lib/db.ts`; no explicit pool configuration or `directUrl` was found.

**PROPOSED:** a managed PostgreSQL instance with `DATABASE_URL` supplied as environment configuration, `prisma migrate deploy` as the schema release step (the script exists as `db:deploy`), connection pooling suitable for serverless or multi-instance hosting, and tested backup/restore. The baseline explicitly records that **no backup/restore policy exists** and that schema/migrations are uncommitted user work requiring preservation and deliberate drift resolution before any deployment.

**Status:** **PARTIAL** — partial. PostgreSQL compatibility and local operation are **EXISTING**; managed database deployment is **PROPOSED** and not deployed.

---

## 12. Benefits of cloud hosting (academic mapping)

Each benefit below is a general cloud property, followed by its concrete ShadTech relevance and an honest status. None of these benefits is currently realised through a platform deployment.

| Cloud hosting benefit | ShadTech relevance | Concrete evidence / example | Status |
|---|---|---|---|
| Elastic scalability | Traffic spikes on public forms and AI chat | Input limits exist; shared rate-limit store is absent (`lib/rate-limit.ts`) | **PARTIAL** / **PROPOSED** |
| Reduced infrastructure management | No server patching for the platform team | No platform-managed host exists today; PaaS pattern would supply it | **PROPOSED** |
| Managed backups and recovery | Protect tickets, invoices, audit logs | No backup/restore policy found; drift and cascade risks recorded | **PROPOSED** |
| Built-in availability patterns | Multi-instance app + managed DB failover | No health endpoints, no multi-instance state strategy | **PROPOSED** |
| Global HTTPS delivery | Secure access for EN/AR users | Security headers and CSP exist; no public URL or domain evidenced | **PARTIAL** / **PROPOSED** |
| Pay-as-you-go capacity | Align cost with semester/demo usage | No provider, region, or billing resource assumed | **PROPOSED** |
| Centralised observability | Diagnose auth/AI failures | `instrumentation.ts` console JSON only; no external sink | **PARTIAL** / **PROPOSED** |
| Managed storage lifecycle | Durable avatars and attachments | `.data/avatars` is instance-local; UploadThing path is partial | **PARTIAL** / **PROPOSED** |
| Faster release cycles | Repeatable builds | `next build`, `prisma migrate deploy`, typecheck scripts exist; CI does not build/test the platform | **PARTIAL** / **PROPOSED** |

**Status summary:** the benefits are **PROPOSED** as hosting outcomes; the application-level prerequisites are **EXISTING** or **PARTIAL** as shown.

---

## 13. Consolidated concept–status matrix

| # | Concept | Concrete ShadTech example | Status (label / course term) |
|---:|---|---|---|
| 1 | Cloud computing architecture | App layers in `apps/platform`; local embedded PostgreSQL; no hosting topology | **PARTIAL** — partial (logical layers **EXISTING**, cloud layers **PROPOSED**) |
| 2 | SaaS | Role workspaces, subscriptions data, customer-account isolation; no public service | **PARTIAL** — partial |
| 3 | PaaS | `next build` / `next start` scripts; no provider manifest | **PROPOSED** — proposed |
| 4 | IaaS | VM pattern would fix proxy trust and local storage; no VM or Dockerfile for platform | **PROPOSED** — proposed |
| 5 | Deployment models | Local embedded DB (**EXISTING**); public/hybrid/community | **PARTIAL** — partial |
| 6 | Scalability | DB sessions and AI limits **EXISTING**; in-memory limiter and local avatars **PARTIAL** | **PARTIAL** — partial |
| 7 | Availability | Graceful degradation **EXISTING**; no health endpoints or redundancy | **PARTIAL** — partial |
| 8 | Reliability | Validation, retries, audit logs **EXISTING**; backups/monitoring absent | **PARTIAL** — partial |
| 9 | Security | CSP, cookies, 2FA, RBAC **EXISTING**; no `trustedOrigins`, no org tenant key | **PARTIAL** — partial |
| 10 | Cloud storage | `.data/avatars` local (**EXISTING**); UploadThing path **PARTIAL**; object storage | **PARTIAL** — partial |
| 11 | Managed databases | PostgreSQL provider compatible, not deployed; local embedded dev DB | **PARTIAL** — partial |
| 12 | Cloud hosting benefits | Build scripts and headers **EXISTING**; hosted benefits | **PROPOSED** — proposed |

---

## 14. Non-claims and evidence boundaries

The following statements must accompany any academic presentation of these concepts:

1. **No deployment exists.** No platform Dockerfile, no platform Compose service, no provider manifest (`vercel.json`, `netlify.toml`, `fly.toml`, `render.yaml`, `railway.json`), and no public URL. All PaaS/IaaS examples are **PROPOSED** patterns.
2. **PostgreSQL `provider = "postgresql"` is a compatibility fact, not a deployment fact.** The only evidenced database runtime is the local embedded development cluster from `scripts/dev-db.ts`.
3. **Backups and monitoring are absent.** There is no production backup/restore policy and no external monitoring sink; `instrumentation.ts` writes console JSON and `/status` is a configuration-readiness page.
4. **Local file storage is not cloud storage.** `lib/avatar-store.ts` uses `.data/avatars`; it is instance-local and not multi-instance safe.
5. **No shared rate-limit store is installed.** `lib/rate-limit.ts` provides only an interface plus in-memory fallback; AI limits use separate Prisma tables.
6. **No organization tenant key exists.** Isolation is per customer account; organization-level tenancy is **PROPOSED** and requires a migration decision.
7. **No explicit `trustedOrigins`.** `lib/auth.ts` has none configured; `TRUSTED_PROXIES` is referenced by name only.
8. **The proxy is cookie-presence only.** Layout guards in `apps/platform/app/**/layout.tsx` and guards in `lib/session.ts` are authoritative.
9. **Legacy artifacts are not platform cloud evidence.** `backend/Dockerfile` and the root `docker-compose.yml` describe the legacy NestJS/Vite stack.
10. **No secret values appear in this document.** Only environment-variable names are used.

**Final statement.** ShadTech is a substantial local codebase whose academic cloud analysis should be framed as: *implemented application layers, partial cloud-readiness, and proposed hosting patterns*. It must not be presented as a deployed SaaS service.
