# ShadTech — Functional and Non-Functional Requirements

## Document control

| Item | Value |
|---|---|
| Course | Cloud Computing — Al-Quds University |
| Project | ShadTech |
| Source of truth | Current working tree, primarily `apps/platform/` |
| Baseline | `docs/execution/PHASE_0_BASELINE.md`, dated 2026-11-29 |
| Evidence rule | Legacy `backend/` and `apps/web/` are not evidence for the active platform. |
| Deployment posture | **Not cloud-deployed** |
| Production gate | **NO-GO** |
| Secret handling | Environment-variable names only; no values inspected or reproduced. |

## 1. Purpose and method

This register converts the Phase 0 baseline into numbered functional requirements (FR) and non-functional requirements (NFR). Each row records a maturity classification, a status qualification, and one or more evidence paths relative to the repository root.

Phase 0 was read-only. No build, test, migration, seed, database command, install, deployment, or state-changing Git command was executed. Accordingly, a source-level implementation is not the same as verified runtime or production behavior.

### 1.1 Classification definitions

| Classification | Meaning in this register |
|---|---|
| **Implemented** | Source and/or schema evidence exists and the baseline records the capability as implemented. |
| **Partial** | Some implementation exists, but a workflow, boundary, security control, or deployment prerequisite is incomplete. |
| **Missing** | No implementation or required artifact was found in the baseline. |
| **Unverified** | Artifacts exist, but execution or production configuration was not verified in Phase 0. |
| **Proposed** | A desired future/cloud state; explicitly **not implemented** in the current working tree. |

---

## 2. Functional requirements

| ID | Requirement | Classification | Status | Evidence path(s) |
|---|---|---|---|---|
| FR-001 | Users can register, sign in, and sign out through Better Auth. | Implemented | Email/password, 8–128 character policy, and auto sign-in are recorded in the baseline. | `apps/platform/lib/auth.ts`; `apps/platform/app/api/auth/[...all]/route.ts`; `docs/execution/PHASE_0_BASELINE.md` §5.2 |
| FR-002 | Users can reset passwords and use 2FA. | Implemented | 1-hour reset token, webhook delivery, production fail-closed behavior, and 2FA plugin are recorded. | `apps/platform/lib/auth.ts`; `apps/platform/prisma/schema.prisma` (`Verification`, `TwoFactor`); baseline §5.2 |
| FR-003 | Sessions are authoritative, expiring, and reject suspended/inactive users. | Implemented | 7-day expiry, 1-day refresh, secure cookies, per-request re-read of role/status/permissions. Production header behavior is separately Unverified. | `apps/platform/lib/auth.ts`; `apps/platform/lib/session.ts`; `apps/platform/proxy.ts`; baseline §5.2 |
| FR-004 | Access control uses five roles and fourteen permissions with per-user overrides. | Partial | Role/permission model exists, but `requireRole()` uses `hasRole()` only across 34 action call sites in 13 files; `isTicketStaff()` also ignores overrides. | `apps/platform/lib/permissions.ts`; `apps/platform/lib/session.ts`; `apps/platform/lib/tenant-access.ts`; baseline §5.3 |
| FR-005 | A customer profile is created after user creation. | Implemented | Recorded in the auth baseline. | `apps/platform/lib/auth.ts`; `apps/platform/prisma/schema.prisma` (`CustomerProfile`) |
| FR-006 | The application provides four portals: customer, support, admin, and super-admin. | Implemented | 24 `/dashboard`, 23 `/support`, 57 `/admin`, and 27 `/super-admin` pages are counted in the baseline. | `apps/platform/app/dashboard/`; `apps/platform/app/support/`; `apps/platform/app/admin/`; `apps/platform/app/super-admin/`; baseline §5.1 |
| FR-007 | Customers can create support tickets. | Implemented | UI → action → model trace exists. | `apps/platform/actions/tickets.ts`; `apps/platform/prisma/schema.prisma` (`SupportTicket`); baseline §6.1 |
| FR-008 | Staff can reply, assign, claim, and change ticket status/priority. | Implemented | Ticket message/admin/super-admin actions exist. Authorization override gap from FR-004 still applies. | `apps/platform/actions/ticket-messages.ts`; `apps/platform/actions/admin-tickets.ts`; `apps/platform/actions/super-admin-tickets.ts`; baseline §6.1 |
| FR-009 | Ticket activity and notifications are recorded and surfaced. | Implemented | Activity-log and notification helpers/models exist. | `apps/platform/lib/audit.ts`; `apps/platform/lib/notifications.ts`; `apps/platform/prisma/schema.prisma` (`TicketActivityLog`, `Notification`) |
| FR-010 | Ticket attachments can be uploaded and retrieved. | Partial | Action and model exist, but the binary upload flow is recorded as incomplete. | `apps/platform/actions/ticket-attachments.ts`; `apps/platform/prisma/schema.prisma` (`TicketAttachment`); baseline §11 |
| FR-011 | Administrators can manage the service catalogue. | Implemented | Service CRUD action exists and public service pages exist. | `apps/platform/actions/admin-services.ts`; `apps/platform/app/services/`; `apps/platform/prisma/schema.prisma` (`Service`, `ServiceCategory`) |
| FR-012 | Service requests can be created by customers and transitioned by staff. | Partial | Staff status-transition action and model exist; portal/administrative views are mostly list/status. | `apps/platform/actions/service-requests.ts`; `apps/platform/prisma/schema.prisma` (`ServiceRequest`); baseline §6.2 |
| FR-013 | Subscription plans can be created and deactivated. | Partial | Plan mutations are limited; broader billing lifecycle is read-oriented. | `apps/platform/actions/admin-plans.ts`; `apps/platform/app/admin/plans/page.tsx`; `apps/platform/app/super-admin/plans/page.tsx` |
| FR-014 | Invoices, payments, quotations, and contracts are visible. | Partial | Read views and models exist; no payment/refund mutation was found. | `apps/platform/app/admin/invoices/page.tsx`; `apps/platform/app/admin/payments/page.tsx`; `apps/platform/app/admin/quotations/page.tsx`; `apps/platform/app/admin/contracts/page.tsx`; `apps/platform/prisma/schema.prisma` |
| FR-015 | Real payments and refunds are executed through a provider. | Missing | Baseline states no real payment execution or refund action. | `docs/execution/PHASE_0_BASELINE.md` §6.2; §11 |
| FR-016 | Blog, knowledge, FAQ, testimonial, industry, product, solution, partner, and plan content can be managed. | Implemented | Content/catalogue CRUD actions exist. | `apps/platform/actions/admin-content.ts`; `admin-blog.ts`; `admin-knowledge.ts`; `admin-industries.ts`; `admin-products.ts`; `admin-solutions.ts`; `admin-partners.ts`; `admin-plans.ts`; baseline §6.1 |
| FR-017 | Public visitors can submit contact, quote, consultation, and assessment requests. | Implemented | Lead-capture actions exist. Assessment form rate limiting is separately recorded as missing. | `apps/platform/actions/contact.ts`; `apps/platform/actions/public-forms.ts`; `apps/platform/actions/assessment.ts`; baseline §11 |
| FR-018 | An AI chat endpoint uses OpenRouter and returns assistant responses. | Partial | Endpoint, model selection, and API-key name exist; security gaps are recorded in NFR-005. | `apps/platform/app/api/ai/chat/route.ts`; `apps/platform/lib/rate-limit.ts`; baseline §4 |
| FR-019 | AI conversations, messages, cached answers, and rate-limit events are persisted. | Partial | Schema and helper exist; persistence does not remove the endpoint's security gaps. | `apps/platform/prisma/schema.prisma` (`AIConversation`, `AIMessage`, `AICachedAnswer`, `AIRateLimit`); `apps/platform/lib/ai-history.ts` |
| FR-020 | Live chat supports send, list, reply, and fetch operations. | Partial | Actions exist; baseline records customer chat as read-only beyond the API/actions. | `apps/platform/actions/live-chat.ts`; `apps/platform/prisma/schema.prisma` (`ChatSession`, `ChatMessage`); baseline §6.2 |
| FR-021 | Users can mark notifications as read individually or all at once. | Partial | Mark-read actions exist; notification settings section is unavailable. | `apps/platform/actions/notifications.ts`; baseline §6.2–6.3 |
| FR-022 | Appointments can be scheduled and managed. | Partial | Model and pages exist; baseline records no create/update action. | `apps/platform/prisma/schema.prisma` (`Appointment`); baseline §6.2 |
| FR-023 | CMDB/ITSM covers assets, problems, changes, SLA, and maintenance. | Partial | Several actions exist; CI relations, tasks, and workflows are read-only. | `apps/platform/actions/admin-assets.ts`; `admin-itsm.ts`; `admin-maintenance.ts`; `apps/platform/prisma/schema.prisma`; baseline §6.2 |
| FR-024 | CRM/sales covers leads, clients, partners, and products. | Partial | CRUD actions exist; opportunities and sales pipeline are read-only. | `apps/platform/actions/admin-leads.ts`; `admin-clients.ts`; `admin-partners.ts`; `admin-products.ts`; baseline §6.2 |
| FR-025 | Administrators can view audit logs and export CSV. | Implemented | Audit helper, model, action, and views exist. | `apps/platform/lib/audit.ts`; `apps/platform/actions/super-admin-audit.ts`; `apps/platform/prisma/schema.prisma` (`AuditLog`); baseline §6.1 |
| FR-026 | A super-admin control center manages users, staff, tenants, services, tickets, audit, reports, security, settings, and usage. | Partial | Control center exists; roles/permissions and billing/usage sections are limited. | `apps/platform/app/super-admin/`; `apps/platform/actions/super-admin.ts`; `super-admin-user-control.ts`; `super-admin-audit.ts`; baseline §6.1–6.3 |
| FR-027 | Interface supports Arabic and English with RTL/LTR direction. | Implemented | Two dictionaries, direction helper, locale cookie, and root layout `lang`/`dir` exist. | `apps/platform/i18n/en.json`; `i18n/ar.json`; `apps/platform/lib/dictionaries.ts`; `apps/platform/app/layout.tsx`; baseline §4 |
| FR-028 | Full organization-level tenancy with tenant-scoped business records. | Missing | No `tenantId`; only seven `organizationId` occurrences; 60 of 63 models lack a direct organization/tenant key. | `apps/platform/prisma/schema.prisma`; `apps/platform/lib/tenant-access.ts`; baseline §7.1 and §11 |
| FR-029 | PDF export is available. | Missing | Baseline states PDF export is explicitly unavailable; no fake PDF generation found. | `docs/execution/PHASE_0_BASELINE.md` §6.3 |
| FR-030 | Platform is deployed to a cloud environment with a public URL. | Missing | No Dockerfile, compose service, provider manifest, HTTPS/domain evidence, or public URL. | `docs/execution/PHASE_0_BASELINE.md` §8.2 |

---

## 3. Non-functional requirements

### 3.1 General and application NFRs

| ID | Requirement | Classification | Status | Evidence path(s) |
|---|---|---|---|---|
| NFR-001 | Authentication uses protected cookies, password policy, reset controls, and 2FA. | Partial | controls implemented; explicit `trustedOrigins` absent. | `apps/platform/lib/auth.ts`; `apps/platform/proxy.ts`; baseline §5.2–5.3 |
| NFR-002 | Authorization decisions are consistent across layouts and server actions. | Partial | `requireRole()` bypasses per-user overrides; customer dashboard/profile boundary differs; `CONTENT_MANAGER` has no login portal. | `apps/platform/lib/permissions.ts`; `lib/session.ts`; baseline §5.3 |
| NFR-003 | Incoming requests are validated before database writes. | Implemented | Zod schemas are used in server actions, e.g. ticket and service-request transitions. | `apps/platform/actions/service-requests.ts`; `actions/tickets.ts`; `actions/contact.ts` |
| NFR-004 | Sensitive configuration is supplied by environment variables, not source code. | Partial | Variable names exist and `.env` files are ignored; deployment-time secret injection is not evidenced. | `apps/platform/.env.example`; `apps/platform/.gitignore`; `.gitignore`; baseline §8.1 |
| NFR-005 | AI chat enforces request limits and fails closed when controls are unavailable. | Partial | Rate limits and message slicing exist, but no explicit request byte cap and public toggle fails open on DB error. | `apps/platform/app/api/ai/chat/route.ts` (lines 98–106, 272–321); baseline §11 |
| NFR-006 | Security headers and cookies are correctly applied in production. | Unverified | Per-request nonce CSP and secure cookies are coded; production HSTS/CSP behavior was not verified. | `apps/platform/proxy.ts`; `apps/platform/lib/auth.ts`; baseline §5.2 and §11 |
| NFR-007 | Rate limiting protects authentication, AI, and public forms. | Partial | Better Auth rules and AI limits exist; in-memory fallback is used, shared store not installed, assessment form lacks rate limiting. | `apps/platform/lib/auth.ts`; `apps/platform/lib/rate-limit.ts`; `apps/platform/app/api/ai/chat/route.ts`; baseline §8.2 and §11 |
| NFR-008 | Localization covers both supported languages without missing keys. | Partial | Dictionaries and a check script exist; the i18n check was not executed in Phase 0. | `apps/platform/i18n/en.json`; `i18n/ar.json`; `apps/platform/scripts/check-i18n.ts`; `apps/platform/package.json:15` |
| NFR-009 | Data access performance is supported by appropriate indexes. | Partial | 53 `@@index` declarations exist; 21 relation scalar fields lack an obvious leading index. No measured performance run exists. | `apps/platform/prisma/schema.prisma`; baseline §7 and §11 |
| NFR-010 | Repeated expensive operations are cached safely. | Partial | AI cached answers exist; no general application cache evidence was found. | `apps/platform/prisma/schema.prisma` (`AICachedAnswer`); `apps/platform/app/api/ai/chat/route.ts` |
| NFR-011 | Audit records are written for sensitive operations and are reviewable. | Implemented | Audit helper, model, views, and CSV export exist. | `apps/platform/lib/audit.ts`; `apps/platform/actions/super-admin-audit.ts`; `apps/platform/prisma/schema.prisma` (`AuditLog`) |
| NFR-012 | Database constraints protect integrity. | Partial | 76 relations, 58 `onDelete` clauses, and 2 `@@unique` declarations exist; drift, cascade/orphan risks, and globally unique business numbers remain. | `apps/platform/prisma/schema.prisma`; `apps/platform/prisma/migrations/`; baseline §7.1–7.2 |
| NFR-013 | The codebase is maintainable through typed code and static checks. | Unverified | TypeScript and `typecheck`/`lint` scripts exist, but Phase 0 did not execute them. | `apps/platform/package.json:9,26,69`; `apps/platform/tsconfig.json` |
| NFR-014 | Automated tests guard unit, UI, and source-level security behavior. | Partial | Vitest, Playwright, and 9 source-guard scripts exist; DB-touching tests require an isolated environment and approval. | `apps/platform/tests/`; `apps/platform/scripts/security/`; `apps/platform/package.json:16-23`; baseline §10 |
| NFR-015 | CI verifies the active platform. | Partial | `.github/workflows/ci.yml` runs typecheck, root build, format, and backend tests; no platform build/test/migration job was found. | `.github/workflows/ci.yml`; baseline §8.2 |
| NFR-016 | Dependency vulnerabilities are known and remediated. | Unverified | Historical reports cite 14 advisories; no fresh `npm audit` was run in Phase 0. | `apps/platform/package.json`; baseline §9 |
| NFR-017 | Privacy and terms information is available to users. | Partial | Public pages exist; no formal privacy/compliance assessment was found. | `apps/platform/app/privacy/page.tsx`; `apps/platform/app/terms/page.tsx` |
| NFR-018 | The interface is accessible to users with assistive technology. | Unverified | No accessibility audit evidence in the baseline. | `apps/platform/app/` component tree; baseline §11 (no accessibility finding recorded) |

### 3.2 Cloud-relevant NFRs — proposed versus implemented

The following requirements are central to the Cloud Computing course. **Proposed** means the capability is a target design, not present in the current working tree. No item in this table should be reported as implemented unless its classification says so.

| ID | Requirement | Classification | Status | Evidence path(s) |
|---|---|---|---|---|
| NFR-019 | Application is deployed to a cloud runtime and reachable through a public HTTPS URL. | **Proposed** | Not implemented. Baseline records no deployment, Dockerfile, compose service, provider manifest, or URL. | `docs/execution/PHASE_0_BASELINE.md` §8.2; `apps/platform/package.json` |
| NFR-020 | Infrastructure is defined as code (Docker/compose/provider manifests). | **Proposed** | Not implemented for the platform; existing compose covers legacy backend/web only. | `docs/execution/PHASE_0_BASELINE.md` §8.2; `docker-compose.yml` |
| NFR-021 | A managed PostgreSQL service with connection pooling and TLS is used. | **Proposed** | Not implemented. `DATABASE_URL` is referenced, but no managed DB, `directUrl`, or explicit pool config is evidenced. | `apps/platform/prisma/schema.prisma`; `apps/platform/lib/db.ts`; baseline §8.1–8.2 |
| NFR-022 | Uploads use durable object storage rather than local disk. | **Partial / Proposed** | Local avatar storage exists at `.data/avatars`; object storage is proposed. UploadThing route exists but is not evidence of configured cloud storage. | `apps/platform/lib/avatar-store.ts`; `apps/platform/app/api/profile/avatar/upload/route.ts`; `apps/platform/app/api/uploadthing/[[...slug]]/route.ts`; baseline §8.2 |
| NFR-023 | Rate-limit state is shared across application instances. | **Partial / Proposed** | Shared store interface exists but is not installed in production; in-memory fallback remains. | `apps/platform/lib/rate-limit.ts`; baseline §8.2 and §11 |
| NFR-024 | Health, liveness, and readiness endpoints support cloud orchestration. | **Missing / Proposed** | No `/api/health`, `/api/readyz`, or `/api/livez`; `app/status/page.tsx` is configuration readiness only. | `apps/platform/app/status/page.tsx`; `apps/platform/app/api/`; baseline §8.2 |
| NFR-025 | Logs, metrics, and traces are exported to an external observability sink. | **Partial / Proposed** | Structured console logs exist in instrumentation; no external sink, tracing, or metrics found. | `apps/platform/instrumentation.ts`; baseline §8.2 |
| NFR-026 | Production backup and tested restore procedures exist. | **Missing / Proposed** | No production backup/restore policy found. | `docs/execution/PHASE_0_BASELINE.md` §8.2 and §11 |
| NFR-027 | Background jobs are processed asynchronously with retries. | **Missing / Proposed** | No job queue found. | `docs/execution/PHASE_0_BASELINE.md` §8.2 |
| NFR-028 | CI/CD deploys only after platform build, test, and migration checks pass. | **Partial / Proposed** | CI exists but does not build/test the platform or run migrations; no deploy stage found. | `.github/workflows/ci.yml`; `apps/platform/package.json`; baseline §8.2 |
| NFR-029 | Production readiness gate is satisfied. | **Missing — NO-GO** | Gate is **PARTIAL / NO-GO** in the baseline. Cloud deployment must not proceed without separate approval. | `docs/execution/PHASE_0_BASELINE.md` §8.2 and §12 |
| NFR-030 | Full multi-tenant organization isolation is available. | **Missing / Proposed** | Customer-account isolation only; no organization-level tenancy in the business schema. | `apps/platform/prisma/schema.prisma`; `apps/platform/lib/tenant-access.ts`; baseline §7.1 and §11 |

---

## 4. Coverage summary

| Requirement family | Implemented | Partial | Missing | Unverified | Proposed | Total |
|---|---:|---:|---:|---:|---:|---:|
| Functional (FR-001–FR-030) | 13 | 13 | 4 | 0 | 0 | 30 |
| Non-functional general (NFR-001–NFR-018) | 2 | 12 | 0 | 4 | 0 | 18 |
| Non-functional cloud (NFR-019–NFR-030) | 0 | 4 | 5 | 0 | 3 | 12 |
| **Total** | **15** | **29** | **9** | **4** | **3** | **60** |

The summary reflects the classification assigned in the tables above. Mixed classifications such as `Partial / Proposed` are counted under **Partial**; `Missing / Proposed` is counted under **Missing**.

---

## 5. Acceptance constraints for later work

1. Do not change any FR/NFR status without a new evidence path and a dated verification record.
2. Do not treat source presence as runtime verification; builds, tests, migrations, and deployments require explicit approval and isolated environments where applicable.
3. Do not claim cloud deployment, full organization tenancy, real payments, or production readiness while the baseline gate is **NO-GO**.
4. Preserve the 509-entry working-tree state documented in Phase 0, including the five deleted tracked files and uncommitted schema/migrations.
5. Record environment-variable names only; never reproduce secret values in documentation.
