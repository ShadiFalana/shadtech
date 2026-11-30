# ShadTech — Project Proposal

## Document control

| Item | Value |
|---|---|
| Course | Cloud Computing — Al-Quds University |
| Project | ShadTech |
| Source of truth | Current working tree, primarily `apps/platform/` |
| Baseline | `docs/execution/PHASE_0_BASELINE.md`, dated 2026-11-29 |
| Documentation status | Evidence-based proposal; no implementation work performed for this document |
| Deployment posture | **Not cloud-deployed** |
| Production gate | **NO-GO** |

### Classification legend

| Classification | Meaning |
|---|---|
| **Implemented** | A source trace exists in the current working tree and the baseline records the capability as implemented. |
| **Partial** | Some code, schema, or UI exists, but the workflow, authorization, data model, or deployment posture is incomplete. |
| **Missing** | No credible implementation or required artifact was found in the baseline. |
| **Unverified** | Artifacts exist, but runtime behavior, production configuration, or execution results were not verified in Phase 0. |

No status in this proposal should be read as a production certification. The Phase 0 inspection was read-only; no build, test, migration, seed, database command, install, or deployment was executed.

---

## 1. Project title

**ShadTech — Cloud-Ready IT Services and Technical Support Management SaaS Platform**

The title expresses the intended cloud computing direction of the project. It does **not** assert that the current system is deployed to a cloud provider. In the baseline, ShadTech is a locally developed Next.js application with a PostgreSQL data model and a documented cloud-readiness gap.

---

## 2. Problem statement

Small and mid-sized IT service providers commonly manage service catalogues, support tickets, customers, billing records, and content through disconnected tools. The baseline indicates that ShadTech already addresses part of this problem, but important gaps remain:

- The platform has **172 pages** and **four portals** (`/dashboard`, `/support`, `/admin`, `/super-admin`), yet several routes render an explicit `UnavailablePage` rather than a working workflow. Evidence: `docs/execution/PHASE_0_BASELINE.md`, section 6.3.
- Support ticketing has implemented create, reply, assignment, status, priority, activity-log, and notification traces, while attachment handling remains incomplete. Evidence: `apps/platform/actions/tickets.ts`, `apps/platform/actions/ticket-messages.ts`, `apps/platform/actions/admin-tickets.ts`, `apps/platform/actions/ticket-attachments.ts`.
- Service requests have a staff status-transition action and a data model, but portal/administrative coverage is mostly list-and-status. Evidence: `apps/platform/actions/service-requests.ts`, `apps/platform/prisma/schema.prisma`.
- Billing models and read views exist, but there is no real payment execution or refund action. Evidence: `apps/platform/prisma/schema.prisma`, `apps/platform/app/admin/invoices/page.tsx`, `apps/platform/app/admin/payments/page.tsx`; baseline section 6.2.
- Authorization is defined through five roles and fourteen permissions, but residual gaps exist, including `requireRole()` not applying per-user permission overrides and no login portal for `CONTENT_MANAGER`. Evidence: `apps/platform/lib/permissions.ts`, `apps/platform/lib/session.ts`; baseline section 5.3.
- Organization-level tenant isolation is not supported by the current business schema; customer-account isolation exists, but full organization tenancy does not. Evidence: `apps/platform/prisma/schema.prisma`; baseline sections 7.1 and 11.
- There is no platform Dockerfile, compose service, provider manifest, public URL, health endpoint, shared rate-limit store, production backup policy, or external observability sink. Evidence: baseline section 8.2.

The academic problem is therefore twofold: (1) deliver a coherent IT services/support platform from the implemented and partial modules, and (2) evaluate honestly what prevents the current system from being operated as a cloud-hosted production service.

---

## 3. Proposed solution

### 3.1 Solution concept

ShadTech is proposed as a multilingual SaaS platform for IT service catalogue browsing, service requests, support ticketing, customer self-service, staff support operations, administrative content management, and super-admin oversight. The intended architecture is a Next.js App Router application backed by PostgreSQL through Prisma, with Better Auth for authentication, role/permission-based authorization, OpenRouter-mediated AI assistance, and English/Arabic interfaces with LTR/RTL direction.

### 3.2 Verified technical baseline

| Layer | Baseline fact | Classification | Evidence |
|---|---|---|---|
| Framework | Next.js **16.4.6**, App Router | Implemented | `apps/platform/package.json:7,41` |
| UI | React **19.3.0** / React DOM **19.3.0** | Implemented | `apps/platform/package.json:45-46` |
| Language | TypeScript (`^5`, resolved 5.9.3 in baseline) | Implemented | `apps/platform/package.json:69`; baseline section 4 |
| Styling | Tailwind CSS **4.3.3**, CSS-first configuration | Implemented | `apps/platform/package.json:67`; `apps/platform/app/globals.css` |
| Database | PostgreSQL via Prisma **6.19.3** | Implemented | `apps/platform/prisma/schema.prisma:5-8`; `apps/platform/package.json:31,44` |
| Data model | **63 models**, **15 enums** | Implemented | `apps/platform/prisma/schema.prisma`; baseline section 7 |
| Authentication | Better Auth **1.7.25** with Prisma adapter | Implemented | `apps/platform/lib/auth.ts`; `apps/platform/package.json:36` |
| AI integration | OpenRouter via `fetch` in `/api/ai/chat` | Partial | `apps/platform/app/api/ai/chat/route.ts`; baseline section 11 |
| Localization | Arabic/English dictionaries with RTL/LTR direction | Implemented | `apps/platform/i18n/en.json`, `apps/platform/i18n/ar.json`, `apps/platform/lib/dictionaries.ts`, `apps/platform/app/layout.tsx` |
| Application size | **172 pages**, **41 server actions** (server-action files), **5 API routes**, **4 portals** | Implemented | baseline sections 5.1 and 5.2 |
| Ports of entry | Public site plus customer, support, admin, and super-admin portals | Implemented | `apps/platform/app/` directory tree |

### 3.3 Cloud proposal versus current reality

The cloud-computing proposal is to introduce a managed PostgreSQL service, a stateless application runtime behind HTTPS, object storage for uploads, a shared rate-limit store, centralized logs/metrics, health probes, automated CI/CD, and backup/restore procedures. All of these items are **Proposed**, not implemented, in the current baseline.

**Current reality:** the platform is **not cloud-deployed**, has no public URL, and the production gate is **NO-GO**. The proposal must not be presented as an achieved deployment.

---

## 4. Project objectives

| ID | Objective | Classification | Evidence / qualification |
|---|---|---|---|
| O1 | Provide role-oriented portals for customers, support staff, administrators, and super administrators. | Implemented | `apps/platform/app/dashboard/`, `app/support/`, `app/admin/`, `app/super-admin/`; baseline section 5.1 |
| O2 | Deliver secure authentication with password policy, reset flow, 2FA, DB-backed sessions, and audit hooks. | Implemented | `apps/platform/lib/auth.ts`; baseline section 5.2 |
| O3 | Enforce role and permission-based authorization consistently across server actions. | Partial | `apps/platform/lib/permissions.ts`, `lib/session.ts`; `requireRole()` override gap in baseline section 5.3 |
| O4 | Manage the end-to-end support ticket lifecycle. | Implemented | `apps/platform/actions/tickets.ts`, `ticket-messages.ts`, `admin-tickets.ts`, `super-admin-tickets.ts` |
| O5 | Complete service-request handling across customer and staff views. | Partial | `apps/platform/actions/service-requests.ts`; baseline section 6.2 |
| O6 | Provide billing visibility and plan management. | Partial | `apps/platform/actions/admin-plans.ts`; invoice/payment pages; baseline section 6.2 |
| O7 | Integrate AI assistance with persistence, caching, and rate limiting. | Partial | `apps/platform/app/api/ai/chat/route.ts`; `prisma/schema.prisma`; security gaps in baseline section 11 |
| O8 | Support Arabic and English interfaces with correct text direction. | Implemented | `apps/platform/i18n/`, `lib/dictionaries.ts`, `app/layout.tsx` |
| O9 | Establish a cloud deployment and operational posture suitable for production. | Missing / Proposed | Baseline section 8.2; **NO-GO** |
| O10 | Achieve full organization-level tenancy and real payment processing. | Missing / Proposed | Baseline sections 7.1 and 11 |

---

## 5. Target users

| User group | Intended need | Current coverage | Classification |
|---|---|---|---|
| Public visitor / prospective customer | Browse services, products, solutions, knowledge content, pricing, and submit contact/quote/consultation/assessment requests. | Public pages and lead-capture actions exist. | Implemented, with some forms lacking rate limiting (Partial security control). |
| Customer | View dashboard, manage profile, create tickets, request services, view invoices/quotes/contracts and notifications. | Dashboard portal and ticket creation exist; several sections are read-only or unavailable. | Partial |
| Support agent | Work the support queue, reply to tickets, update status/priority, claim/assign work, and handle live chat. | Support portal and ticket/live-chat actions exist. | Partial |
| Administrator / content manager | Manage blog, knowledge, FAQ, testimonials, services, products, industries, partners, plans, and users. | Admin portal and content actions exist; `CONTENT_MANAGER` has no login portal and some admin pages are unavailable. | Partial |
| Super administrator | Manage users, staff, tenants, audit, reports, security, settings, and platform-wide usage. | Control center exists; roles/permissions and billing/usage sections are limited. | Partial |
| Academic evaluator / instructor | Review source evidence, architecture, requirements, and honest deployment gaps. | This documentation pack and the Phase 0 baseline provide traceable evidence. | Implemented for documentation scope |

---

## 6. Stakeholders

| Stakeholder | Interest | Current relationship to the project |
|---|---|---|
| Student developer (Shadi Falana) | Builds and documents the platform for the Cloud Computing course. | Author of the current working-tree implementation and academic deliverables. |
| Instructor (Al- Hassan Sarrar) | Evaluates cloud concepts, design decisions, and evidence quality. | Primary academic assessor. |
| Faculty of Information Technology – Dual Studies | Academic oversight and curriculum alignment. | Institutional stakeholder. |
| Customers and end users | Self-service, support visibility, and localized interaction. | Represented by customer portal and public site; not live production users. |
| Support and administrative staff | Operational ticket and catalogue workflows. | Represented by support/admin portals; workflows are partially complete. |
| Database and hosting provider | Managed PostgreSQL, runtime, HTTPS, and backups. | **Proposed only**; no provider manifest or public URL exists. |
| Payment provider | Payment execution, refunds, and webhooks. | **Proposed only**; no real payment integration is implemented. |
| AI provider (OpenRouter) | Model inference for the assistant endpoint. | Integration exists in source; API-key environment variable name is recorded, value is not. |

---

## 7. Project scope

### 7.1 In scope — implemented or partially implemented

- Next.js 16.4.6 App Router application with React 19.3.0, TypeScript, and Tailwind 4.3.3 (`apps/platform/`).
- PostgreSQL/Prisma 6.19.3 data layer with 63 models and 15 enums (`apps/platform/prisma/schema.prisma`).
- Better Auth 1.7.25 authentication, DB-backed sessions, password reset, 2FA, and audit hooks (`apps/platform/lib/auth.ts`).
- Five roles and fourteen permissions with per-user overrides (`apps/platform/lib/permissions.ts`, `lib/session.ts`).
- Four portals: customer `/dashboard`, staff `/support`, admin `/admin`, and super-admin `/super-admin`.
- Support ticket lifecycle, service catalogue, service-request status transitions, content/catalogue CRUD, public lead capture, notifications, audit views, and AI chat endpoint.
- English/Arabic dictionaries with RTL/LTR layout selection (`apps/platform/i18n/`, `lib/dictionaries.ts`, `app/layout.tsx`).
- Source-level security scripts and test scaffolding (`apps/platform/scripts/security/`, `apps/platform/tests/`).

### 7.2 Out of scope — not implemented in the baseline

- Cloud deployment, public DNS/HTTPS endpoint, provider manifests, and platform Dockerfile.
- Production-grade health probes, shared rate-limit store, external logging/tracing/metrics, backup/restore policy, and job queue.
- Real payment execution, refunds, and payment-provider webhooks.
- Full organization-level tenancy; the schema has no `tenantId` and only limited `organizationId` usage.
- PDF generation; the baseline states PDF export is explicitly unavailable.
- Completion of all placeholder pages and read-only modules.

### 7.3 Cloud-computing academic scope

The cloud component of this proposal is an analytical and design scope: map the existing application to SaaS/PaaS/IaaS concepts, identify deployment blockers, and define proposed NFRs. It is not an implementation claim. The current production gate remains **NO-GO**.

---

## 8. Functional requirements

The full numbered register is maintained in `docs/academic/07_FUNCTIONAL_AND_NON_FUNCTIONAL_REQUIREMENTS.md`. The proposal-level summary below uses the same requirement IDs.

| ID | Requirement | Classification | Key evidence |
|---|---|---|---|
| FR-001 | User registration, login, logout | Implemented | `apps/platform/lib/auth.ts`, `app/api/auth/[...all]/route.ts` |
| FR-002 | Password reset and 2FA | Implemented | `apps/platform/lib/auth.ts`, `prisma/schema.prisma` |
| FR-003 | Session management and suspended-user rejection | Implemented | `apps/platform/lib/auth.ts`, `lib/session.ts`, `proxy.ts` |
| FR-004 | RBAC across five roles and fourteen permissions | Partial | `apps/platform/lib/permissions.ts`, `lib/session.ts`; baseline section 5.3 |
| FR-005 | Customer profile creation | Implemented | `apps/platform/lib/auth.ts`, `prisma/schema.prisma` |
| FR-006 | Four portal experiences | Implemented | `apps/platform/app/dashboard/`, `support/`, `admin/`, `super-admin/` |
| FR-007 | Create support ticket | Implemented | `apps/platform/actions/tickets.ts` |
| FR-008 | Ticket reply, assignment, claim, status/priority update | Implemented | `apps/platform/actions/ticket-messages.ts`, `admin-tickets.ts`, `super-admin-tickets.ts` |
| FR-009 | Ticket activity logs and notifications | Implemented | `apps/platform/lib/audit.ts`, `lib/notifications.ts`, `prisma/schema.prisma` |
| FR-010 | Ticket attachments | Partial | `apps/platform/actions/ticket-attachments.ts`; baseline section 11 |
| FR-011 | Service catalogue CRUD | Implemented | `apps/platform/actions/admin-services.ts`, `app/services/` |
| FR-012 | Service requests | Partial | `apps/platform/actions/service-requests.ts`, `prisma/schema.prisma` |
| FR-013 | Subscription-plan management | Partial | `apps/platform/actions/admin-plans.ts` |
| FR-014 | Invoice/payment/quotation/contract visibility | Partial | `apps/platform/app/admin/invoices/`, `admin/payments/`, `admin/quotations/`, `admin/contracts/` |
| FR-015 | Real payment execution and refunds | Missing | Baseline section 6.2; no mutation action found |
| FR-016 | Blog, knowledge, FAQ, and catalogued content CRUD | Implemented | `apps/platform/actions/admin-content.ts`, `admin-blog.ts`, `admin-knowledge.ts`, `admin-products.ts` |
| FR-017 | Public contact, quote, consultation, assessment capture | Implemented | `apps/platform/actions/contact.ts`, `public-forms.ts`, `assessment.ts` |
| FR-018 | OpenRouter AI chat | Partial | `apps/platform/app/api/ai/chat/route.ts` |
| FR-019 | AI conversation/message/cache/rate-limit persistence | Partial | `apps/platform/prisma/schema.prisma`, `lib/ai-history.ts` |
| FR-020 | Live chat send/list/reply/fetch | Partial | `apps/platform/actions/live-chat.ts` |
| FR-021 | Notifications mark-read | Partial | `apps/platform/actions/notifications.ts`; settings unavailable |
| FR-022 | Appointments | Partial | `apps/platform/prisma/schema.prisma`; baseline section 6.2 |
| FR-023 | CMDB/ITSM assets, problems, changes, SLA | Partial | `apps/platform/actions/admin-assets.ts`, `admin-itsm.ts`, `admin-maintenance.ts` |
| FR-024 | CRM/sales leads, clients, partners, products | Partial | `apps/platform/actions/admin-leads.ts`, `admin-clients.ts`, `admin-partners.ts`, `admin-products.ts` |
| FR-025 | Audit log viewing and CSV export | Implemented | `apps/platform/actions/super-admin-audit.ts`, `lib/audit.ts` |
| FR-026 | Super-admin control center | Partial | `apps/platform/app/super-admin/`; baseline sections 6.1–6.3 |
| FR-027 | Arabic/English UI with RTL/LTR | Implemented | `apps/platform/i18n/`, `lib/dictionaries.ts`, `app/layout.tsx` |
| FR-028 | Full organization-level tenancy | Missing | `apps/platform/prisma/schema.prisma`; baseline section 7.1 |
| FR-029 | PDF export | Missing | Baseline section 6.3 |
| FR-030 | Cloud deployment and public URL | Missing | Baseline section 8.2 |

---

## 9. Non-functional requirements

| Area | Classification | Evidence / qualification |
|---|---|---|
| Authentication security | Partial | Secure cookies, 2FA, reset rules and rate rules exist in `apps/platform/lib/auth.ts`; `trustedOrigins` is not explicitly configured (baseline section 5.3). |
| Authorization correctness | Partial | Permission overrides exist in `apps/platform/lib/permissions.ts`, but `requireRole()` uses role only in `lib/session.ts`. |
| Input validation | Implemented | Zod schemas used across server actions, e.g. `apps/platform/actions/service-requests.ts`. |
| AI security | Partial | `apps/platform/app/api/ai/chat/route.ts` has rate limits, but no explicit request byte cap and a public toggle that fails open on DB error (baseline section 11). |
| Performance | Partial | 53 schema indexes exist, but 21 relation scalar fields lack an obvious leading index; no platform performance run was executed. |
| Availability | Missing / Proposed | No `/api/health`, `/api/readyz`, or `/api/livez`; `apps/platform/app/status/page.tsx` is configuration readiness, not live telemetry. |
| Scalability | Partial / Proposed | Prisma singleton exists, but no explicit pooling/direct URL, local avatar storage, in-memory rate-limit fallback, and no job queue. |
| Maintainability | Partial | TypeScript, ESLint, Vitest, Playwright, and source guards exist; Phase 0 did not execute builds/tests. |
| Auditability | Implemented | `apps/platform/lib/audit.ts`, `prisma/schema.prisma` `AuditLog`, `actions/super-admin-audit.ts`. |
| Cloud deployment | Missing / Proposed | No Dockerfile, compose service, provider manifest, managed DB evidence, HTTPS/domain evidence, or public URL. |
| Observability | Partial / Proposed | Structured console logs in `apps/platform/instrumentation.ts`; no external sink, tracing, or metrics found. |
| Production readiness | Missing — **NO-GO** | Baseline sections 8.2 and 12. |

The complete numbered NFR register, including explicit **Implemented** versus **Proposed** classification, is in `docs/academic/07_FUNCTIONAL_AND_NON_FUNCTIONAL_REQUIREMENTS.md`.

---

## 10. Expected outcomes

1. **Academic outcome:** a complete, evidence-linked proposal for the Cloud Computing course that does not overstate the system's maturity.
2. **Functional outcome:** a documented inventory of implemented and partial workflows across authentication, ticketing, service requests, catalogue/content, billing views, AI, live chat, notifications, and super-admin operations.
3. **Cloud outcome:** a clear gap analysis showing that cloud deployment is proposed, not achieved, with **NO-GO** as the current production gate.
4. **Security outcome:** explicit recording of authorization, AI, rate-limiting, origin, header, and dependency gaps as inputs for later remediation.
5. **Data outcome:** a factual description of the 63-model/15-enum Prisma schema without claiming full organization tenancy or real payment processing.
6. **Evaluation outcome:** reproducible documentation traces to `apps/platform/` and `docs/execution/PHASE_0_BASELINE.md`, so an instructor can verify each classification from the working tree.

---

## 11. Limitations

1. **No cloud deployment.** The platform has no provider manifest, public URL, or HTTPS/domain evidence. Production gate: **NO-GO**.
2. **No full organization tenancy.** The baseline records zero `tenantId` occurrences and only seven `organizationId` occurrences limited to organization/location/department structures. Customer-account isolation is not equivalent to multi-tenant organization isolation.
3. **No real payments.** Invoice, payment, quotation, and contract features are read-oriented; plan create/deactivate exists, but payment execution and refunds do not.
4. **Partial authorization.** Per-user overrides are not applied by `requireRole()`; `CONTENT_MANAGER` has no login portal; Better Auth `trustedOrigins` is not explicit.
5. **Partial AI security.** The public assistant toggle fails open when the database is unavailable, and the chat endpoint lacks an explicit request byte cap.
6. **Placeholder and read-only modules.** Sixteen unique routes render `UnavailablePage`, and several modules remain read-only.
7. **Operational gaps.** No health probes, shared rate-limit store, external logging/metrics, production backup policy, or background job queue.
8. **Local-only storage.** `.data/avatars` local filesystem storage is not safe for multiple application instances.
9. **Verification limits.** Phase 0 did not run builds, tests, migrations, seeds, dependency audits, or database queries; runtime behavior claims are therefore **Unverified** where source evidence alone is insufficient.
10. **Working-tree state.** The baseline records 139 modified, 5 deleted, and 365 untracked entries. Deleted tracked files and uncommitted schema/migrations are preserved user state.
11. **Historical dependency advisories.** Fourteen advisories are recorded historically; no fresh `npm audit` was run in Phase 0.

---

## 12. Future improvements

| Priority | Improvement | Current classification | Proposed direction |
|---|---|---|---|
| P0 | Cloud deployment | Missing / Proposed | Select a runtime and region, add manifests, configure managed PostgreSQL, HTTPS, domain, and secrets through environment variables only. |
| P0 | Production gate | NO-GO | Complete security, backup, health, observability, CI/CD, and migration verification before any GO decision. |
| P0 | Organization tenancy | Missing / Proposed | Introduce a tenant/organization key across business models, decide isolation strategy, and plan an explicit migration with approval. |
| P1 | Authorization consistency | Partial | Apply effective permissions in `requireRole()` and `isTicketStaff()`; define a login path for `CONTENT_MANAGER`; add `trustedOrigins`. |
| P1 | AI security | Partial | Add strict request-size limits, fail closed on configuration/DB errors, centralize AI rate limiting, and audit prompt content handling. |
| P1 | Rate limiting and uploads | Partial | Install the shared store interface in production and replace local avatar storage with object storage. |
| P1 | Observability and reliability | Missing / Proposed | Add health/liveness/readiness endpoints, external logs, metrics, tracing, and tested backup/restore procedures. |
| P2 | Billing completion | Partial | Add server-validated payment/refund workflows through a provider, without storing secret values in source. |
| P2 | Placeholder completion | Partial / Missing | Implement or explicitly remove unavailable routes and read-only modules according to an approved product plan. |
| P2 | CI/CD and testing | Partial | Add platform build, typecheck, unit tests, source guards, and migration checks to CI; run DB-touching tests only in isolated environments. |
| P2 | Performance | Partial | Index the identified relation scalars, add query budgets, and collect measured performance evidence before tuning. |
| P2 | Documentation alignment | Partial | Keep `apps/platform` documentation authoritative and prevent legacy `backend/` and `apps/web/` descriptions from being reused as current facts. |

---

## 13. Evidence basis

This proposal relies on:

- `docs/execution/PHASE_0_BASELINE.md` — authoritative counts, statuses, gaps, and deployment posture.
- `apps/platform/package.json` — framework, UI, styling, database, auth, and test tooling versions.
- `apps/platform/prisma/schema.prisma` — entity and enum inventory, relation and tenancy facts.
- `apps/platform/lib/` — authentication, authorization, session, rate-limit, audit, notification, and i18n helpers.
- `apps/platform/actions/` — 41 server-action files implementing partial and complete workflows.
- `apps/platform/app/` — 172 pages, API routes, portals, and unavailable-route evidence.
- `apps/platform/i18n/` — English and Arabic dictionaries.

Legacy `backend/` and `apps/web/` are historical/parallel stacks and are not used to support any claim in this proposal.
