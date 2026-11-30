# ShadTech — Final Project Report

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Report status:** Complete submission draft for the local working build  
**Source of truth:** current working tree, primarily `apps/platform`  
**Status date:** 2026-11-30  
**Deployment posture:** **Not cloud-deployed** — local runtime only at `http://localhost:3000`  
**Production gate:** **NO-GO** (`docs/execution/EXECUTION_STATUS.md`)  
**Companion checklist:** `13_ASSIGNMENT_COMPLIANCE_CHECKLIST.md` maps the course brief item by item to evidence  

---

## How to read this report

This report is written from source and runtime evidence, not from aspirations. Every capability is labelled with one of the following statuses.

| Label | Meaning |
|---|---|
| `Implemented` | A source-traceable capability exists in `apps/platform` and is usable in the local build. |
| `Partial` | Code or a data model exists, but a workflow, guard, view, or integration is limited. |
| `Missing` | No implementation evidence was found. |
| `Unverified` | Evidence exists, but production, provider, or deployment behaviour was not checked. |
| `Proposed` | An academic design option only. No resource, manifest, domain, or URL exists. |
| `Not performed (optional)` | The course brief marks the item optional and project constraints forbid the action. |

Evidence keys used throughout:

| Key | Full reference |
|---|---|
| `[AC-01]` | `docs/academic/01_PROJECT_PROPOSAL.md` |
| `[AC-02]` | `docs/academic/02_SYSTEM_ARCHITECTURE.md` |
| `[AC-03]` | `docs/academic/03_DATABASE_DESIGN.md` |
| `[AC-04]` | `docs/academic/04_ER_DIAGRAM.md` |
| `[AC-05]` | `docs/academic/05_CLOUD_COMPUTING_CONCEPTS.md` |
| `[AC-06]` | `docs/academic/06_ROLES_AND_FUNCTIONAL_DOCUMENTATION.md` |
| `[AC-07]` | `docs/academic/07_FUNCTIONAL_AND_NON_FUNCTIONAL_REQUIREMENTS.md` |
| `[AC-09]` | `docs/academic/09_INSTALLATION_AND_SETUP_GUIDE.md` |
| `[AC-10]` | `docs/academic/10_FINAL_REPORT_STRUCTURE.md` |
| `[AC-11]` | `docs/academic/11_PRESENTATION_OUTLINE.md` |
| `[AC-13]` | `docs/academic/13_ASSIGNMENT_COMPLIANCE_CHECKLIST.md` |
| `[BASE]` | `docs/execution/PHASE_0_BASELINE.md` |
| `[P6]` | `docs/execution/PHASE_6_FINAL_REPORT.md` and companion Phase 6 reports |
| `[STATUS]` | `docs/execution/EXECUTION_STATUS.md` |
| `[SRC]` | Direct working-tree path, e.g. `apps/platform/lib/permissions.ts` |

`backend/` and `apps/web/` are legacy/parallel stacks. They are not evidence of the active platform product.

---

## Abstract

ShadTech is a browser-based IT services and technical support management platform developed for the Cloud Computing course. It addresses a practical problem for small and mid-sized IT service providers: customer requests, support tickets, service catalogues, customer records, notifications, and reporting are usually handled in disconnected tools. The active application is a Next.js 16 App Router project with a PostgreSQL data model accessed through Prisma, Better Authentication, five roles with a fourteen-permission model, four role-oriented portals, bilingual Arabic/English interfaces, and a broad set of server actions covering ticketing, service requests, catalogue content, administration, and super-administration.

The academic cloud component is treated honestly. SaaS-shaped functionality is implemented locally; PaaS and IaaS hosting patterns are designed and explained but not provisioned. The development database is an embedded PostgreSQL cluster, not a managed cloud database; deployment, a public URL, and production migration were deliberately not performed under the project constraints. The current production gate is **NO-GO**. Local runtime verification on 2026-11-30 confirmed that the homepage, the three role login pages, and the readiness/liveness endpoints return HTTP 200 without server-side errors, and the automated typecheck, lint, unit, multi-user isolation, i18n, CSP, and build checks passed. The project is therefore suitable for a controlled academic demonstration with explicit limitations, not for production or online-delivery claims.

---

## Chapter 1 — Introduction

### 1.1 Background

Small and mid-sized IT service providers manage a service catalogue, inbound customer requests, support tickets, billing artefacts, and public content. When these live in separate tools, staff lose traceability, customers cannot see request status, and administrators cannot produce coherent operational reports. A single web application with role-specific workspaces and a shared database reduces that fragmentation.

### 1.2 Problem statement

The baseline records a functionally broad codebase but an incomplete operational product: placeholder pages, read-only modules, no cloud deployment, no public URL, no organization-level tenancy, and no real payment execution `[BASE]` §§6, 8, 11. The academic problem is therefore twofold:

1. deliver a coherent IT-services/support SaaS application from the implemented and partial modules; and
2. evaluate honestly what prevents the current system from being operated as a cloud-hosted production service.

Full problem statement, stakeholders, objectives, and scope are in `[AC-01]` §§2–7.

### 1.3 Objectives

| ID | Objective | Status | Evidence |
|---|---|---|---|
| O1 | Browser-based application with role-oriented portals | `Implemented` | `apps/platform/app/{dashboard,support,admin,super-admin}` |
| O2 | Registration, login, authentication, password reset, 2FA | `Implemented` | `apps/platform/lib/auth.ts`, `app/auth/**` |
| O3 | Multiple roles and permissions | `Implemented` (one login gap) | `apps/platform/lib/permissions.ts`, `lib/session.ts` |
| O4 | CRUD over core business entities | `Implemented` / `Partial` by module | `apps/platform/actions/**` |
| O5 | Dashboards for users | `Implemented` | four portal layouts |
| O6 | Users access only authorized data | `Partial` | `apps/platform/lib/tenant-access.ts`; customer boundary only |
| O7 | Cloud database and online deployment | `Not performed (optional)` | local embedded PostgreSQL; no provider manifest |
| O8 | Explain SaaS, PaaS, IaaS, architecture, and cloud benefits | `Implemented` in documentation | `[AC-05]`, this report Chapter 2 and 8 |

### 1.4 Report organisation

Chapters 2–3 cover cloud concepts and requirements; Chapters 4–7 describe the as-built architecture, database, security model, and functionality; Chapter 8 presents the cloud deployment design and actual status; Chapters 9–11 cover verification, compliance, limitations, and future work; Chapter 12 concludes. The item-by-item course brief mapping is in `[AC-13]`.

---

## Chapter 2 — Cloud Computing Concepts and Service Models

### 2.1 SaaS — what ShadTech provides

SaaS delivers a complete application over a network so that users do not manage the runtime or database. ShadTech provides the following SaaS-shaped features locally `[AC-05]` §2:

- browser interfaces for public visitors, customers, support agents, administrators, and super administrators;
- centrally stored users, sessions, tickets, services, customers, billing views, notifications, AI conversations, and audit records;
- role-oriented dashboards and workflows rather than a single generic interface;
- English/Arabic interfaces with correct LTR/RTL direction;
- per-user account boundaries and per-user browser storage for recent searches and drafts.

**Status:** `Implemented` as an application; `Proposed` as a public subscription service. Subscription plans exist as data, but real payment execution and public multi-tenant onboarding are absent.

### 2.2 PaaS — what was used

> Required by the brief: “Which PaaS services they used during development and deployment.”

**Honest answer: no PaaS service was provisioned.** Development used a local Node.js runtime (`next dev`) and an embedded PostgreSQL cluster started by `apps/platform/scripts/dev-db.ts`. No Next.js host, managed database, CDN, secrets manager, or build platform was configured; no `vercel.json`, `fly.toml`, `render.yaml`, or equivalent provider manifest exists `[AC-05]` §3.

The repository contains the scripts a PaaS provider would invoke — `dev`, `build` (`next build`), and `start` (`next start`) in `apps/platform/package.json` — and configuration is injected through environment-variable names. A **Proposed** PaaS pattern would connect the repository to a Next.js-capable platform, attach managed PostgreSQL, inject configuration values (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OPENROUTER_API_KEY`, `UPLOADTHING_TOKEN`), and expose HTTPS. No such deployment was performed.

### 2.3 IaaS — how it could be used

> Required by the brief: “How IaaS could be used to host their application.”

**Proposed** `[AC-05]` §4: provision one or more virtual machines to run the Next.js process behind a reverse proxy, a separate PostgreSQL instance reachable only through a private network, firewall rules, a load balancer for horizontal scaling, object storage for avatars, and central log/metric collection. This would make two current local-only areas operable at scale: shared rate-limit state instead of the in-process fallback, and shared avatar storage instead of `.data/avatars`. No VM, image, network configuration, or infrastructure manifest exists in the working tree.

### 2.4 Deployment models

| Model | Current status for ShadTech |
|---|---|
| Local/private development | `Implemented` — embedded PostgreSQL and local filesystem storage. This is local hosting, not a private cloud service. |
| Public cloud (PaaS/IaaS) | `Proposed` — design only, no provider resource or public URL. |
| Hybrid | `Proposed` — the code already calls external OpenRouter and UploadThing endpoints, but that is third-party service use, not a hybrid deployment. |
| Community cloud | `Proposed` — no arrangement evidenced. |

### 2.5 Benefits of cloud services instead of local hosting

`Proposed` benefits, not realised in this build `[AC-05]` §§6–9:

- **Elasticity and scale:** add instances behind a load balancer; requires stateless request handling and shared external state.
- **Managed operations:** provider handles runtime patching, hardware, and database failover.
- **Durability:** managed backups, tested restores, and object storage instead of a local `.pgdata` directory and local avatar files.
- **Observability:** central logs, metrics, alerts, and health probes instead of console-only logging.
- **Trade-offs:** provider dependency, configuration responsibility, cost management, and a shared-responsibility security model.

---

## Chapter 3 — Requirements Analysis

### 3.1 Mandatory requirements from the course brief

| # | Brief requirement | Status | Evidence |
|---|---|---|---|
| R1 | Real-world problem and SaaS proposal | `Implemented` | `[AC-01]` §§2–3 |
| R2 | Web-based application | `Implemented` | `apps/platform/app`, `components`, `package.json` |
| R3 | Registration, login, authentication | `Implemented` | `apps/platform/lib/auth.ts`, `app/auth/**`, `actions/auth.ts` |
| R4 | Multiple roles and permissions | `Implemented` (one gap) | `apps/platform/lib/permissions.ts`, `lib/session.ts` |
| R5 | Cloud-hosted database (optional) | `Not performed (optional)` | `apps/platform/scripts/dev-db.ts`; managed DB `Proposed` |
| R6 | CRUD operations | `Implemented`/`Partial` | `apps/platform/actions/**` |
| R7 | Dashboard for users | `Implemented` | four portals |
| R8 | Authorized data only | `Partial` | `apps/platform/lib/tenant-access.ts`; customer boundary |
| R9 | Cloud deployment (optional) | `Not performed (optional)` | no provider manifest or URL |
| R10 | Online URL demonstration (optional) | `Not performed (optional)` | local `http://localhost:3000` |

The complete item-by-item mapping, including cloud-concept explanations and the deliverable index, is `[AC-13]`. The numbered engineering register (FR-001…FR-030, NFR-001…NFR-030) is `[AC-07]`.

### 3.2 Explicitly deferred or unmet

- Organization-level tenancy: `Missing` at database level; customer-account isolation only `[P6]` tenancy report.
- Real payment execution/refunds, PDF export: `Missing`.
- Cloud deployment, public URL, managed database, shared object storage, shared rate-limit store, external monitoring, backup/restore drill: `Missing`/`Proposed` `[P6]`.
- Several placeholder pages and read-only modules: `Partial` `[BASE]` §6.3.
- Dependency advisories: open; automated remediation blocked by incompatible major downgrades `[P6]` dependency report.

---

## Chapter 4 — System Architecture

### 4.1 Actual architecture

```mermaid
flowchart TB
    B["Browser / PWA<br/>EN/AR, LTR/RTL"]
    P["proxy.ts<br/>cookie-presence redirect + CSP"]
    PORTALS["App Router portals<br/>/dashboard · /support · /admin · /super-admin"]
    ACT["Server Actions + API handlers<br/>actions/** · app/api/**"]
    LIB["Shared libraries<br/>session · permissions · tenant-access<br/>audit · notifications · rate-limit"]
    PRISMA["PrismaClient<br/>lib/db.ts"]
    DB[("Local embedded PostgreSQL<br/>127.0.0.1:5433<br/>shadtech_platform")]
    FILES[("Local filesystem<br/>.data/avatars")]
    EXT["External services<br/>OpenRouter · UploadThing"]

    B --> P --> PORTALS --> ACT --> LIB --> PRISMA --> DB
    ACT --> FILES
    ACT --> EXT
```

**Status:** `Implemented` as a local logical architecture `[AC-02]`. The proxy performs a cookie-presence redirect and applies CSP; it is **not** the authoritative role validator. Layout guards and `lib/session.ts` are authoritative.

### 4.2 Presentation layer

Next.js 16.4.6 App Router with React 19.3.0 and Tailwind CSS 4.3.3. Public marketing pages and four authenticated portals share components and bilingual dictionaries (`apps/platform/i18n/en.json`, `ar.json`; `lib/dictionaries.ts`; `app/layout.tsx` sets `lang`/`dir`).

### 4.3 Server layer and shared libraries

Server actions under `apps/platform/actions/` implement business mutations with Zod validation and role/permission checks. API handlers cover authentication (`app/api/auth/[...all]`), AI chat, profile avatar upload/serve, readiness (`/api/readyz`), and liveness (`/api/livez`). Shared libraries centralise session re-reads, permission calculation, customer ownership predicates, audit writes, notifications, and rate limiting. Database-backed sessions and `React.cache()`-wrapped session/workspace reads reduce repeated work.

### 4.4 Authentication and authorization architecture

Better Auth with a Prisma adapter provides email/password authentication, database-backed sessions, 2FA, password-reset delivery, and audit hooks. On each request `getSession()` re-reads the authoritative `User.role`, `status`, `grantedPermissions`, and `revokedPermissions` rather than trusting the cookie. Role-specific login pages reject portal mismatches. See Chapter 6.

### 4.5 Integration architecture

External calls are environment-configured: OpenRouter for AI chat and UploadThing integration; secret **values** are never recorded in documentation, only variable names. Password-reset delivery uses a webhook and fails closed in production when unconfigured.

---

## Chapter 5 — Database Design

### 5.1 Environment

PostgreSQL via Prisma 6.19.3. The development database is embedded and started by `apps/platform/scripts/dev-db.ts`, using a persistent `.pgdata` directory on `127.0.0.1:5433` with database `shadtech_platform`. This is a local database, **not** a cloud-hosted database `[AC-03]`.

### 5.2 Model inventory

`apps/platform/prisma/schema.prisma` defines **63 models** and **15 enums** `[SRC]`. Model groups:

| Group | Representative models |
|---|---|
| Identity and auth | `User`, `Account`, `Session`, `Verification`, `TwoFactor`, `AccountRequest`, `CustomerProfile`, `EmployeeProfile` |
| Services and requests | `ServiceCategory`, `Service`, `ServiceRequest`, `Appointment`, `Quotation`, `Contract` |
| Support | `SupportTicket`, `TicketMessage`, `TicketAttachment`, `TicketActivityLog`, `ChatSession`, `ChatMessage` |
| Billing | `SubscriptionPlan`, `Subscription`, `Invoice`, `Payment`, `Expense` |
| Content and CRM | `BlogPost`, `KnowledgeArticle`, `FAQ`, `Testimonial`, `Product`, `ProductCategory`, `Industry`, `Partner`, `Client`, `Lead`, `Opportunity`, `Solution` |
| ITSM / CMDB / projects | `Asset`, `AssetHistory`, `ConfigurationItem`, `CIRelation`, `Problem`, `ChangeRequest`, `Release`, `SLAPolicy`, `Workflow`, `Project`, `Task` |
| AI, audit, notifications | `AIConversation`, `AIMessage`, `AICachedAnswer`, `AIRateLimit`, `AuditLog`, `Notification` |
| Organization structures | `Organization`, `OrganizationMembership`, `Location`, `Department`, `SystemSetting` |

Enums: `Role`, `AccountRequestStatus`, `TicketStatus`, `TicketPriority`, `SubscriptionStatus`, `BillingPeriod`, `InvoiceStatus`, `PaymentStatus`, `Locale`, `Theme`, `ContractStatus`, `AppointmentStatus`, `UserStatus`, `ExpenseStatus`, `AssetStatus`.

### 5.3 Simplified relationship view

```mermaid
erDiagram
    User ||--o| CustomerProfile : owns
    User ||--o{ Session : has
    User ||--o{ Notification : receives
    CustomerProfile ||--o{ SupportTicket : creates
    CustomerProfile ||--o{ ServiceRequest : creates
    CustomerProfile ||--o{ Subscription : holds
    CustomerProfile ||--o{ Invoice : billed
    SupportTicket ||--o{ TicketMessage : contains
    SupportTicket ||--o{ TicketAttachment : contains
    SupportTicket ||--o{ TicketActivityLog : records
    ServiceCategory ||--o{ Service : groups
    User ||--o{ AIConversation : owns
    AIConversation ||--o{ AIMessage : contains
```

The full schema-derived ER diagram is `[AC-04]`.

### 5.4 Integrity and isolation observations

- Keys, relations, and cascade rules are defined in the Prisma schema; unique business numbers and drift on permission arrays are recorded as risks `[AC-03]`, `[P6]`.
- **Enforced isolation boundary:** the customer account. `apps/platform/lib/tenant-access.ts` exposes `ownsCustomerRecord`, `ownsUserRecord`, `canReadTicket`, `canManageTicket`, and `customerRecordWhere`; dashboard reads and customer mutations pin `customerId = profile.id`, while notifications and AI conversations are scoped by `userId` `[SRC]`.
- **Limitation:** there is no `tenantId` on business records. `organizationId` appears only on `OrganizationMembership`, `Location`, and `Department`; staff roles are global. Organization-level tenancy is therefore `Missing` `[P6]` tenancy report.
- Schema/migration drift requires a new forward migration; applied migrations were not rewritten and no production migration was executed `[P6]`.

---

## Chapter 6 — Roles, Permissions, and Security

### 6.1 Role and permission model

Five roles are defined in `apps/platform/lib/permissions.ts` and the Prisma `Role` enum: `SUPER_ADMIN`, `ADMIN`, `SUPPORT_AGENT`, `CONTENT_MANAGER`, `CUSTOMER`. Fourteen permissions cover portal/support/admin/super-admin access, ticket view/manage, customer view, content manage, assets manage, reports, settings, users, tenants, and audit `[AC-06]` §2.

Effective permissions are computed as:

```text
effective = role base permissions + valid per-user grants - valid per-user revokes
```

`superAdmin.access`, `tenants.manage`, and `users.manage` are role-bound: per-user override arrays cannot grant or revoke them. Guards prevent removing or suspending the last super administrator and prevent non-super-admins from modifying a super-admin account.

### 6.2 Role summary

| Role | Login page | Landing page | Distinctive access |
|---|---|---|---|
| `SUPER_ADMIN` | `/auth/admin/login` | `/super-admin` | All 14 permissions; platform control center |
| `ADMIN` | `/auth/admin/login` | `/admin` | 12 permissions; no super-admin/tenant control |
| `SUPPORT_AGENT` | `/auth/staff/login` | `/support` | Tickets, customers, assets, reports |
| `CONTENT_MANAGER` | **None permitted** | `/admin/blog` intended | Content, admin, reports — `Partial` login gap |
| `CUSTOMER` | `/auth/customer/login` | `/dashboard` | Own portal and own tickets |

### 6.3 Enforcement points

- Layout guards: `app/admin/layout.tsx` (`admin.access`), `app/support/layout.tsx` (`support.access`), `app/super-admin/layout.tsx` plus `lib/super-admin.ts` (`superAdmin.access`), `app/dashboard/layout.tsx` (`requireCustomerProfile`).
- Server actions call `requireRole`, `requirePermission`, `requireSuperAdmin`, or customer-ownership helpers before mutation. Strict `requireRole` checks were applied in the current work so per-user permission overrides are respected `[P6]` runtime security report.
- `proxy.ts` only redirects when no session cookie is present; it does not validate a session or role.
- Session lifecycle: 7-day expiry with refresh, secure cookies in production, suspended users rejected, per-request authoritative re-read, and super-admin session revocation.

### 6.4 Additional current-work controls

- Avatar route hardening and upload rate limiting; CSP extended for `https://*.ufs.sh`; sanitised logs; a single HSTS source `[P6]`.
- Per-user browser storage keys in `apps/platform/lib/client-user-store.ts` isolate recent searches and drafts between accounts; storage events are filtered by key. Live-chat polling is guarded against overlap and pauses when the document is hidden.
- Automated guards: `apps/platform/tests/unit/client-user-store.test.ts` (6 behavioural tests) and `apps/platform/scripts/security/multi-user-isolation.test.ts` (10 source checks).

### 6.5 Residual security findings

- `CONTENT_MANAGER` cannot log in through the provided portals (`Partial`).
- Organization tenancy absent; some `customerId` fields are nullable, so inferred ownership is not safe for every model.
- Explicit Better Auth `trustedOrigins` is not configured; production header behaviour was not verified against a live provider.
- Dependency advisories remain open; automated remediation failed with `ERESOLVE` because suggested fixes are incompatible major downgrades `[P6]`.
- Production CSP/HSTS, concurrency under real load, and provider behaviour remain `Unverified`.

---

## Chapter 7 — Functional Implementation

### 7.1 Customer portal

`/dashboard` provides a user dashboard, tickets, new-ticket creation, services, invoices, profile, password/session controls, and notifications. Reads are pinned to the customer profile; creations pin `customerId`. Recent searches and the new-ticket draft are isolated per user.

### 7.2 Support workspace

`/support` provides ticket queues, ticket detail, replies, claim/assign/triage, status and priority changes, attachments, live chat, customer views, and service-request status transitions. Representative actions: `actions/support-queue.ts`, `ticket-messages.ts`, `ticket-attachments.ts`, `admin-tickets.ts`.

### 7.3 Administration and super-administration

`/admin` covers services, products, blog, knowledge, FAQs, testimonials, industries, partners, solutions, leads, clients, projects, assets, ITSM, invoices, users, and account-request review. `/super-admin` covers users, staff, organizations, roles/permission overrides, plans, subscriptions, audit, reports, and platform settings. Representative actions: `actions/admin-services.ts`, `admin-products.ts`, `admin-blog.ts`, `admin-knowledge.ts`, `admin-leads.ts`, `admin-projects.ts`, `admin-itsm.ts`, `admin-invoices.ts`, `admin-users.ts`, `super-admin-user-control.ts`, `super-admin-entity-control.ts`, `super-admin-organization.ts`, `super-admin-services.ts`.

### 7.4 Capability status summary

| Capability | Status | Note |
|---|---|---|
| Registration, login, logout, reset, 2FA | `Implemented` | Three supported login portals |
| Ticket lifecycle and replies | `Implemented` | Activity log and notifications |
| Service catalogue CRUD | `Implemented` | Public and admin views |
| Service requests | `Partial` | Customer/staff lifecycle limited |
| Content and catalogue CRUD | `Implemented` | Blog, knowledge, FAQ, products, and more |
| Billing visibility | `Partial` | Read views; no payment/refund mutation |
| AI chat | `Partial` | Endpoint, history, caching, limits; known caveats |
| Live chat | `Partial` | Send/list/reply/fetch actions; polling hardened |
| Notifications and audit | `Implemented`/`Partial` | Mark-read and CSV export; settings unavailable |
| Real payment execution, PDF export | `Missing` | No provider mutation or PDF generation |
| Organization tenancy | `Missing` | Customer boundary only |

Full CRUD matrix, unavailable-page register, and requirement IDs are in `[AC-01]` §8, `[AC-07]`, and `[BASE]` §6.

---

## Chapter 8 — Cloud Deployment Design and Current Status

### 8.1 Current state

Local Next.js development server on `http://localhost:3000`, embedded PostgreSQL on `127.0.0.1:5433/shadtech_platform`, local avatar storage, console-only logging, in-process rate-limit fallback. No public URL, DNS record, TLS certificate, provider account, or deployment artefact.

### 8.2 Proposed PaaS deployment

```mermaid
flowchart LR
    GH["Source repository"] --> CI["Hosted build: next build"]
    CI --> RT["Managed Next.js runtime<br/>HTTPS endpoint"]
    RT --> DB[("Managed PostgreSQL<br/>pooling + TLS + backups")]
    RT --> OBJ[("Object storage<br/>avatars/uploads")]
    RT --> SEC["Env-injected configuration<br/>names only"]
    RT --> OBS["External logs / metrics / alerts"]
```

### 8.3 Proposed IaaS deployment

A VM or VM pool running the Next.js process behind a reverse proxy; a separate PostgreSQL instance on a private subnet; firewall rules; a load balancer; shared object storage; central logging and metrics; automated backup and tested restore. This pattern is `Proposed`, not provisioned.

### 8.4 Data and migration strategy

Use `npm run db:platform:generate` after schema changes, `prisma migrate deploy` for reviewed migrations, and keep seed scripts away from any verified database. Applied migrations are immutable; drift is resolved with a new forward migration. No production migration was executed in this project.

### 8.5 Configuration and secrets

Only environment-variable names are documented: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OPENROUTER_API_KEY`, `UPLOADTHING_TOKEN`, `PASSWORD_RESET_WEBHOOK_URL`, `MONITORING_WEBHOOK_URL`, `TRUSTED_PROXIES`. No values are reproduced.

### 8.6 Readiness endpoints and observability

`/api/readyz` and `/api/livez` exist and returned HTTP 200 in the local verification. They support orchestration probes but do not constitute an external monitoring system. Structured request logging exists; there is no external sink, tracing, or alert routing `[P6]`.

### 8.7 Deployment decision record

Deployment and an online URL are marked optional in the course brief. Project constraints prohibit cloud resource creation, DNS changes, real credentials, public publishing, production database migration, and deployment; the production gate is **NO-GO** `[STATUS]`. The academically correct treatment is to explain PaaS and IaaS designs, demonstrate the local application, and state plainly that no cloud deployment or public URL exists. See `[AC-13]` §7.

---

## Chapter 9 — Testing, Verification, and Quality Assurance

### 9.1 Automated checks executed on the local working build

| Check | Command | Result |
|---|---|---|
| Type checking | `npm run typecheck -w platform` | Passed |
| Linting | `npm run lint -w platform` | Passed |
| Unit tests | `npm run test:unit -w platform` | 46 tests in 6 files, passed |
| Multi-user isolation guards | `npm run test:multi-user -w platform` | 10 checks, passed |
| i18n keys | `npm run check:i18n -w platform` | 1134 keys, passed |
| CSP source guard | `npx ts-node -P tsconfig.scripts.json --transpile-only scripts/security/web-01-csp.test.ts` | 5 checks, passed |
| Production build | `npm run build -w platform` | Passed |
| Whitespace check | `git diff --check` | Passed (line-ending warnings only) |

### 9.2 Local runtime verification

Executed 2026-11-30 with the platform DB and dev server running:

| Endpoint | Result |
|---|---|
| `/` | 200, content rendered without error digest |
| `/auth/admin/login`, `/auth/staff/login`, `/auth/customer/login` | 200 |
| `/api/readyz`, `/api/livez` | 200 |

No server-side errors appeared in the dev-server log after the platform Prisma client was regenerated.

### 9.3 Test classification and limits

- Source-only and unit tests are safe and were run. DB-touching concurrency scripts require an isolated approved database and were **not** run beyond the permitted local seed.
- Browser concurrency: two tabs in the same browser profile share one session cookie; two accounts require separate profiles or Incognito windows. This is a browser-session property, not an application defect.
- Production headers, provider health, real-load concurrency, and cloud deployment remain `Unverified`.
- CI currently builds legacy stacks; platform build/test is not fully represented in CI `[BASE]` §8.2.

### 9.4 Reproducing the checks

```bash
npm run dev:db -w platform
npm run db:platform:generate
npm run dev:platform
npm run typecheck -w platform
npm run lint -w platform
npm run test:unit -w platform
npm run test:multi-user -w platform
npm run check:i18n -w platform
npm run build -w platform
```

---

## Chapter 10 — Results and Academic Compliance

### 10.1 Brief requirement coverage

| Requirement family | Result |
|---|---|
| Web application, registration/login/auth, roles, CRUD, dashboards | `Implemented` locally |
| Authorized-data access | `Partial` — customer boundary enforced, organization tenancy absent |
| Cloud-hosted database (optional) | `Not performed (optional)` — local embedded PostgreSQL |
| Cloud deployment and online URL (optional) | `Not performed (optional)` — no public URL |
| Cloud concept explanations | `Implemented` in `[AC-05]` and this report |

### 10.2 Deliverable status

| Deliverable | Status | Location |
|---|---|---|
| Project proposal and problem description | Complete | `[AC-01]` |
| System architecture diagram | Complete | `[AC-02]`, `[AC-04]`, Chapter 4 |
| Working SaaS application | Complete locally | `apps/platform`, `http://localhost:3000` |
| Online deployment link | **Not produced (optional)** | none |
| Database design | Complete | `[AC-03]`, `[AC-04]`, Chapter 5 |
| Final project report | Complete | this document |
| Live demonstration and presentation | Ready | `[AC-11]`, `[AC-13]` §6, Appendix E screenshots |

### 10.3 Strengths

- Substantial local functional breadth across four portals and many server actions.
- Explicit role and permission model with per-user overrides and role-bound protections.
- Schema-derived documentation and an ER diagram with honest isolation notes.
- Automated unit, i18n, source-guard, and build checks passing on the local build.
- Evidence discipline: documents distinguish implemented, partial, missing, unverified, and proposed states.

### 10.4 Gaps

- No cloud deployment, public URL, managed database, shared object storage, or external monitoring.
- No organization-level tenancy; customer-account boundary only.
- Incomplete modules: payments, PDF export, several placeholder/read-only pages, content-manager login.
- Open dependency advisories and unresolved migration drift.
- Documentation baseline predates later Phase 6 fixes; this report uses the current working tree as source of truth.

---

## Chapter 11 — Discussion, Limitations, and Future Work

1. **Tenancy first.** Introduce a tenant/organization key on business records and scope every query before any multi-organization release. Current customer-level predicates are not sufficient for organization isolation `[P6]` tenancy report.
2. **Close authorization residuals.** Finish the content-manager login path and keep all role gates consistent with per-user overrides.
3. **Complete functional gaps.** Payment execution/refunds, attachment flows, service-request views, appointments, and placeholder pages.
4. **Operational readiness.** Managed PostgreSQL with pooling and TLS, object storage, shared rate-limit store, job queue, backup/restore drill, external monitoring, and a deployment pipeline.
5. **Security maintenance.** Resolve dependency advisories through supported upgrades, configure trusted origins, verify production headers, and re-run DB-backed concurrency tests in an isolated environment.
6. **Documentation hygiene.** Re-digit counts and stale status labels in earlier academic documents against the current tree; keep the course-brief checklist updated.

Prioritised roadmap and Phase 6 blocker register are in `[P6]` and `docs/audits/IMPROVEMENT_ROADMAP.md`. Nothing in this list is claimed as complete.

---

## Chapter 12 — Conclusion

ShadTech provides a substantial local SaaS implementation for IT services and technical support management: four role portals, authenticated sessions, a five-role permission model, customer-scoped data access, database-backed workflows, bilingual interfaces, and a broad CRUD surface. The Cloud Computing concepts required by the brief are demonstrated by an explicit SaaS/PaaS/IaaS analysis, an as-built architecture, a schema-derived database design, and a proposed cloud topology. Local verification on 2026-11-30 confirmed the application and its health endpoints respond successfully and the automated checks pass.

The cloud component is deliberately analytical: no PaaS or IaaS resource was provisioned, no managed database was connected, no public URL exists, and the production gate remains **NO-GO**. The project is suitable for a controlled academic demonstration with these limitations stated openly, and it is not a production or online-delivery claim.

---

## Appendix A — Submission index

See `[AC-13]` §8 for the ordered list of all academic-pack files and their purposes. Screenshot evidence is collected in Appendix E and stored under `docs/academic/screenshots/`.

## Appendix B — Local demonstration rules

1. Use `http://localhost:3000`; never call it an online URL.
2. Use locally seeded accounts only for the demonstration; do not publish credentials.
3. Use separate browser profiles/Incognito windows to show two users at once.
4. Mark each shown capability with its status from this report.
5. Do not demonstrate unavailable pages, real payments, PDF export, or organization tenancy.
6. Keep the user manual open as a fallback `[AC-08]`.

## Appendix C — Status glossary

See “How to read this report” at the top. `Not performed (optional)` is used only for the two optional cloud items in the course brief.

## Appendix D — Evidence index

All cited academic documents: `docs/academic/00`–`13`. All cited source paths are under `apps/platform/`. Gate and phase evidence: `docs/execution/EXECUTION_STATUS.md`, `docs/execution/PHASE_0_BASELINE.md`, `docs/execution/PHASE_6_FINAL_REPORT.md` and its companion Phase 6 reports.

---

## Appendix E — Screenshots of the local build

All screenshots in this appendix were captured on 2026-11-30 from the running local development server at `http://localhost:3000`, using the locally seeded demo dataset. They are evidence of the **local working build only**. They do **not** prove cloud deployment, a public URL, production configuration, or production data. No credential values are visible in the captured pages.

### E.1 Public site — `Implemented` locally

![ShadTech public home page](screenshots/01-home.png)

*Figure E.1 — Public home page: marketing surface, navigation, and service positioning.*

![Public services catalogue](screenshots/02-services.png)

*Figure E.2 — Public services catalogue.*

![Subscription plans](screenshots/03-pricing.png)

*Figure E.3 — Pricing page with subscription plans (plans are data only; real payment execution is `Missing`).*

![Knowledge base](screenshots/04-knowledge.png)

*Figure E.4 — Public knowledge base.*

![Blog](screenshots/05-blog.png)

*Figure E.5 — Public blog listing.*

### E.2 Customer portal and sign-in — `Implemented` locally

![Customer dashboard](screenshots/06-customer-dashboard.png)

*Figure E.6 — Customer dashboard after sign-in; customer-scoped summary cards and navigation.*

![Customer tickets](screenshots/07-customer-tickets.png)

*Figure E.7 — Customer ticket list filtered to the signed-in customer profile.*

![Customer sign-in](screenshots/08-customer-login.png)

*Figure E.8 — Customer sign-in portal; password field is empty in the capture.*

### E.3 Staff and support workspace — `Implemented` locally

![Staff sign-in](screenshots/09-staff-login.png)

*Figure E.9 — Staff sign-in portal.*

![Support workspace](screenshots/10-support-workspace.png)

*Figure E.10 — Support agent workspace landing page.*

![Support ticket queue](screenshots/11-support-tickets.png)

*Figure E.11 — Support ticket queue with claim/triage workflow.*

### E.4 Administration and super-administration — `Implemented` locally

![Administrator sign-in](screenshots/12-admin-login.png)

*Figure E.12 — Administrator sign-in portal.*

![Super-admin control center](screenshots/13-super-admin.png)

*Figure E.13 — Super-admin control center after administrator sign-in.*

![Admin dashboard](screenshots/14-admin-dashboard.png)

*Figure E.14 — Administrative dashboard.*

![Admin services catalogue](screenshots/15-admin-services.png)

*Figure E.15 — Administrative service catalogue management page.*

![Super-admin user management](screenshots/16-super-admin-users.png)

*Figure E.16 — Super-admin user management and account controls.*

**Demonstration note:** the seeded accounts are local training data only. Use separate browser profiles or Incognito windows when signing in as more than one role at the same time, because one browser profile shares a single session cookie. Do not present these screenshots as an online deployment or as production evidence.
