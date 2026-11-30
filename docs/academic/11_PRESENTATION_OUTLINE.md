# ShadTech — Presentation Outline

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Baseline:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29)  
**Companion report structure:** `docs/academic/10_FINAL_REPORT_STRUCTURE.md`

This outline supports a 15–20 minute academic presentation with a local demonstration. It is written from the current working tree and the Phase 0 baseline. It contains no secret values, no real credentials, and no claim of cloud deployment.

---

## 1. Presentation rules

1. Use the local base URL `http://localhost:3000`. Do not present it as an online URL.
2. Use a locally provisioned account. Do not show or read out credential values. The development-only demo panel may be hidden with `SHOW_DEMO_CREDENTIALS=false`.
3. Announce at the first demo slide that `demo_` records and `DemoNotice` / `DemoBadge` markers are training data, not verified production data.
4. Mark each demonstrated capability as `Implemented`, `Partial`, `Missing`, or `Unverified`.
5. Do not click through unavailable placeholder pages as if they work.
6. Do not claim payment processing, PDF export, cloud hosting, production readiness, organization-level tenancy, or verified production security.
7. Keep `docs/academic/08_USER_MANUAL.md` open as a fallback if a live route is slow.

---

## 2. Slide-by-slide outline

### Slide 1 — Title and identity

**On screen:** Project title, course, institution, team, date, local-build notice.

**Talking points:**

- Introduce ShadTech as a browser-based IT services and technical support management platform.
- State that the evidence base is the current working tree, with `apps/platform` as the active application.
- State clearly: “This is a local academic build; no public deployment URL is configured.”

**Status:** baseline context.  
**Known limitation:** `backend` and `apps/web` are legacy/parallel stacks and must not be presented as the active product.

---

### Slide 2 — Problem and objectives

**On screen:** Problem → objectives → stakeholders diagram.

**Talking points:**

- Problem: customer requests, tickets, service catalog, customer records, notifications, and reports are often fragmented.
- Objectives: one browser portal per role, central PostgreSQL database, role-based access, dashboards, service/ticket workflows, reporting, and an AI assistant.
- Stakeholders: customer, support agent, administrator, content manager, super administrator.

**Status:** academic scope `Implemented` locally; cloud objectives discussed as proposals.  
**Known limitation:** content-manager login is not usable (`Partial` gap).

---

### Slide 3 — Status snapshot before the demo

**On screen:** Status legend and headline numbers from the baseline.

| Item | Baseline value |
|---|---:|
| Page files | 172 |
| API route handler files | 5 |
| Server-action files | 41 |
| Prisma models | 63 |
| Prisma enums | 15 |
| Roles | 5 |
| Permissions | 14 |

**Talking points:**

- Explain the four statuses: `Implemented`, `Partial`, `Missing`, `Unverified`.
- Say that the platform is functionally broad but not production ready.
- Preview the three honest boundaries: no cloud deployment, no real payment gateway, several placeholder pages.

**Evidence:** `[B0]` §§5, 7.  
**Known limitation:** counts come from the baseline snapshot; do not invent new counts.

---

### Slide 4 — Cloud Computing concepts mapped to ShadTech

**On screen:** SaaS / PaaS / IaaS three-column mapping.

**Talking points:**

- SaaS: browser portals, role dashboards, central DB, tickets, services, reports.
- PaaS (proposed): Next.js-capable host, managed PostgreSQL, env-injected secrets, TLS.
- IaaS (proposed): VMs, reverse proxy, private DB network, firewall, load balancer, shared storage, central logs.
- Explain that the current evidence is local development, not cloud hosting.

**Status:** SaaS features `Implemented` locally; PaaS/IaaS `Proposed`.  
**Known limitation:** no provider manifest, Dockerfile, domain, HTTPS evidence, or public URL.

---

### Slide 5 — Actual system architecture

**On screen:** Mermaid-style flow:

```text
Browser / PWA
  → Next.js 16 App Router + proxy.ts
  → /dashboard  /support  /admin  /super-admin
  → Server Actions (41 files) + API handlers (5 files)
  → lib/session, permissions, tenant-access, audit, notifications
  → PrismaClient
  → PostgreSQL (DATABASE_URL)
  → External services (env-configured)
```

**Talking points:**

- Explain that the proxy handles cookie-presence redirects and CSP, while layout guards make authorization decisions.
- Point out per-request authoritative user re-read in `lib/session.ts`.

**Status:** `Implemented` statically.  
**Known limitation:** production CSP/HSTS and redirect behaviour are `Unverified`.

---

### Slide 6 — Database design and ERD highlights

**On screen:** Simplified ER diagram: `User → CustomerProfile → Ticket / ServiceRequest / Subscription / Invoice`; plus `SupportTicket → TicketMessage / ActivityLog`.

**Talking points:**

- 63 models, 15 enums, PostgreSQL via Prisma.
- Strong areas: auth/session tables, ticket conversation, billing relationships, audit and AI tables.
- Isolation is currently customer-account based, via `lib/tenant-access.ts`.

**Status:** schema `Implemented`; ERD evidence available in academic pack.  
**Known limitation:** no `organizationId` on business records; business numbers are globally unique. Organization-level tenancy is `Missing`.

---

### Slide 7 — Authentication and session lifecycle

**On screen:** Register → verify/sign in → role check → landing page → session re-read → revoke/suspend.

**Talking points:**

- Better Auth, email/password policy 8–128 characters, DB-backed sessions, 7-day expiry with 1-day refresh, 2FA plugin, rate rules.
- Role mismatch signs out only the presented session.
- Super-admin can revoke one session, all sessions, suspend, reset password, and change role/status.

**Live demo:** Open `/auth/customer/login`, then `/auth/staff/login`, then `/auth/admin/login` to show the three supported portals.

**Status:** `Implemented` statically; concurrency `Unverified`.  
**Known limitation:** password reset depends on a configured webhook and fails closed in production when absent.

---

### Slide 8 — Role and permission matrix

**On screen:** Condensed matrix:

| Role | Login | Landing | Distinctive permissions |
|---|---|---|---|
| `SUPER_ADMIN` | Admin | `/super-admin` | All 14, including role-bound platform controls |
| `ADMIN` | Admin | `/admin` | 12; no tenant/super-admin access |
| `SUPPORT_AGENT` | Staff | `/support` | Tickets, customers, assets, reports |
| `CONTENT_MANAGER` | **None** | `/admin/blog` intended | Content, admin, reports |
| `CUSTOMER` | Customer | `/dashboard` | Portal, view tickets |

**Talking points:**

- Explain effective permissions: role base + valid grants − valid revokes.
- Explain role-bound permissions: `superAdmin.access`, `tenants.manage`, `users.manage`.

**Status:** role model `Implemented`; content-manager login `Partial` gap.  
**Known limitation:** `requireRole()` and `isTicketStaff()` still bypass per-user overrides.

---

### Slide 9 — Customer persona demonstration

**On screen:** `/dashboard` → `/dashboard/tickets` → `/dashboard/tickets/new` → `/dashboard/services`.

**Demo sequence:**

1. Show the customer dashboard and any `DemoNotice`.
2. Open an existing ticket, then create a short test ticket.
3. Add a customer reply.
4. Open `/dashboard/services` and show the service request form.

**Talking points:**

- Ticket creation uses a generated `ST-...` number, validation, activity log, and notifications.
- Customers see only tickets tied to their own `CustomerProfile`.
- Service requests move through a controlled state lifecycle.

**Status:** ticket create/reply `Implemented`; service requests `Partial`.  
**Known limitation:** ticket deletion, message editing, and full attachment upload are `Missing`/`Partial`.

---

### Slide 10 — Customer business records and notifications

**On screen:** `/dashboard/invoices`, `/dashboard/payments`, `/dashboard/subscriptions`, `/dashboard/notifications`, `/profile`.

**Demo sequence:**

- Show invoice and payment records as read-only views.
- Show subscription records.
- Mark one notification as read.
- Show profile editing and avatar area.

**Talking points:**

- These pages demonstrate a centralised customer workspace.
- Notification read-state is user-scoped through `userId` checks.

**Status:** notifications mark-read `Implemented`; billing views `Partial`.  
**Known limitation:** no real payment gateway, no payment execution/refund, no notification settings, no PDF export.

---

### Slide 11 — Support agent persona demonstration

**On screen:** `/support` → `/support/triage` → `/support/my-queue` → ticket detail.

**Demo sequence:**

1. Show the support overview and queue views.
2. Open a ticket, claim it if available, add an internal note, and change status/priority.
3. Open `/support/service-requests` and show a valid status transition.
4. Open `/support/chat` to show agent reply flow.

**Talking points:**

- Staff see the full ticket queue; customers are ownership-scoped.
- Internal notes are staff-only; activity logs and notifications follow committed writes.
- Service-request transitions are conditional, so concurrent invalid transitions cannot both succeed.

**Status:** core ticket workflow `Implemented`; service-request views `Partial`.  
**Known limitation:** `/support/conversations`, `/support/organizations`, `/support/saved-responses`, and `/support/sla` are explicitly unavailable.

---

### Slide 12 — Administrator persona demonstration

**On screen:** `/admin` → `/admin/services` → `/admin/blog` → `/admin/customers` → `/admin/account-requests`.

**Demo sequence:**

1. Show the admin overview.
2. Create or toggle a service; show a content list such as blog or FAQ.
3. Inspect customers and account requests.
4. If a pending request exists, explain the approval/session-deletion flow without granting a live privileged role unnecessarily.

**Talking points:**

- Admin has broad operational permissions but cannot access tenant management or super-admin control.
- `users.manage` is role-bound; an admin cannot modify a super-admin target.

**Status:** catalog/content/account-request workflows `Implemented`.  
**Known limitation:** admin-level service deletion was not traced; billing modules are mostly read-oriented; eight admin routes are unavailable.

---

### Slide 13 — Super administrator control center demonstration

**On screen:** `/super-admin` → `/super-admin/users` → `/super-admin/audit` → `/super-admin/reports`.

**Demo sequence:**

1. Show platform overview and usage.
2. Open a user record to show status, role, password reset, verification, and session controls.
3. Show audit log table and CSV export control.
4. Show report date range/section and CSV export; do not promise PDF.

**Talking points:**

- Super-admin is the only role with all 14 permissions.
- Last-super-admin and super-admin-target guards protect role/status changes.
- Reports are computed server-side and exported as CSV with an audit entry.

**Status:** control center `Implemented`; reports `Partial` (CSV only).  
**Known limitation:** roles/permissions pages require `?userId=` for the override editor and are not a general role editor; billing/usage sections are limited.

---

### Slide 14 — Messaging, notifications, and AI assistant

**On screen:** `/dashboard/chat`, `/dashboard/notifications`, `/dashboard/ai` or `/support/ai`.

**Demo sequence:**

- Show a short chat exchange in a demo session.
- Show notification filtering and mark-all-read.
- Ask the AI assistant one general question; show plain-text response behaviour.

**Talking points:**

- Live chat actions scope customers to their own session and allow staff replies.
- AI uses OpenRouter with rate limits, signed-in persistence, and a cached-answer path.

**Status:** live chat `Implemented`; notifications `Partial`; AI `Partial`.  
**Known limitation:** AI provider health is `Unverified`; no request byte cap, public toggle fails open on DB error, `/status` is not live monitoring, and `/dashboard/messages` / `/support/conversations` are unavailable.

---

### Slide 15 — Reports, audit, and security controls

**On screen:** Report table, audit CSV icon, security-control matrix.

**Talking points:**

- Server-side aggregates for users, customers, staff, tickets, services, admin, security.
- CSV export and audit export are audited actions.
- Static controls: Zod validation, safe URL rendering, no raw HTML injection found, secure cookies, CSP design, rate rules, audit hooks.

**Status:** reports/audit `Implemented` for available exports; security mostly static `Implemented`.  
**Known limitation:** PDF export `Missing`; audit writer coverage incomplete; production CSP/HSTS and dependency remediation status are `Unverified` / open.

---

### Slide 16 — Cloud deployment: proposal versus reality

**On screen:** Two columns: “Current” and “Proposed”.

| Current | Proposed |
|---|---|
| Local Next.js dev server | Next.js-capable PaaS or VM + reverse proxy |
| Embedded PostgreSQL | Managed PostgreSQL with TLS and backups |
| Local avatar filesystem | Shared object storage |
| In-memory/process-local rate limiting | Shared rate store |
| No public URL | Domain, HTTPS, health endpoints, monitoring |

**Talking points:**

- Explain why cloud concepts matter and how the architecture would map.
- State the gate explicitly: `PARTIAL / NO-GO`.

**Status:** cloud strategy `Proposed`; current deployment `Missing`.  
**Known limitation:** no Dockerfile, compose service, provider manifest, domain, HTTPS evidence, backup policy, or public URL.

---

### Slide 17 — Testing and verification status

**On screen:** Test inventory table with status labels.

| Category | Script evidence | Status in baseline |
|---|---|---|
| Unit | `test:unit`, Vitest | Available; not run in baseline |
| E2E | `test:e2e`, Playwright | Available; not run in baseline |
| i18n | `check:i18n` | Available; not run in baseline |
| Source-guard security | `test:roles`, `test:super-admin-phase2` | Available; not run in baseline |
| DB-touching security | `test:tenant`, `test:user-control`, `test:concurrency` | Isolated environment required; not run |
| Production build | `build -w platform` | `Unverified` |

**Talking points:**

- Distinguish script availability from executed verification.
- Emphasise the preservation rules: no migration, seed, reset, or destructive command during documentation.

**Status:** test infrastructure `Implemented`; results `Unverified`.  
**Known limitation:** CI does not build or test the platform; root `npm run build` targets legacy stacks.

---

### Slide 18 — Known limitations and risk register

**On screen:** Prioritised limitation list.

1. No cloud deployment or live URL (`Missing`).
2. Organization-level tenancy absent (`Missing` at DB level).
3. Invoice/payment mutations and real gateway absent (`Missing`).
4. PDF export absent (`Missing`).
5. Content-manager login gap (`Partial`).
6. RBAC override bypass paths (`Partial`).
7. Sixteen unavailable pages plus several limited sections (`Partial`/`Missing`).
8. Production headers, build, provider health, concurrency (`Unverified`).

**Talking points:**

- Frame limitations as evidence-based engineering decisions, not hidden failures.
- Mention that the baseline protected 509 pre-existing working-tree entries and did not modify them.

**Evidence:** `[B0]` §11; `[AUDIT]` Part 11.  
**Known limitation:** do not soften any of these items during questions.

---

### Slide 19 — Results and academic compliance

**On screen:** Requirement coverage summary.

| Academic requirement | Status |
|---|---|
| Web-based application | `Implemented` locally |
| Registration/login/auth | `Implemented` |
| Multiple roles and dashboards | `Implemented` with noted gaps |
| CRUD breadth | `Partial` |
| Authorized-data access | `Partial` |
| Cloud-hosted DB | `Missing` / optional in course text |
| Cloud deployment and live URL | `Missing` |
| Academic diagrams/report/slides | Evidence pack prepared under `docs/academic/` |

**Talking points:**

- Summarise what is strong: broad local functionality, role separation, DB-backed workflows, audit/reporting.
- Summarise what is not satisfied: deployment, live URL, full tenancy, complete CRUD.

**Evidence:** `[AUDIT]` Parts 9–10; `[B0]` §11.

---

### Slide 20 — Conclusion and questions

**On screen:** Three concluding statements:

1. ShadTech is a substantial local SaaS implementation for an academic demonstration.
2. Cloud concepts are analysed and design options are proposed, but the system is not cloud-deployed.
3. Production readiness requires deployment, tenancy, authorization, CRUD, operational, and verification gates to be closed.

**Talking points:**

- Close with the evidence-based readiness assessment: local implementation strong, academic deliverables improved, cloud gate `NO-GO`.
- Invite questions; keep the user manual and report structure open for reference.

**Known limitation:** do not end with a slide showing a non-existent public URL or a “production ready” badge.

---

## 3. Demo talking-point checklist

Use these phrases during the live walkthrough:

- “This is the local academic build at `http://localhost:3000`.”
- “This record is marked as demo data; it is not a verified customer.”
- “This page is an honest placeholder; it is explicitly unavailable.”
- “This capability is implemented in the current working tree.”
- “This part is partial: the write path exists but the administrative view is read-oriented.”
- “This is unverified because the baseline did not execute runtime or production checks.”
- “Payment processing and PDF export are out of scope in the current build.”
- “The cloud deployment shown here is a proposal, not a configured environment.”

Avoid these phrases:

- “It is live online.”
- “Payments work.”
- “All roles can log in.”
- “PDF reports are exported.”
- “We fixed all security issues.”
- “The production build passed.”
- “It is fully multi-tenant.”

---

## 4. Evidence references for slides

| Topic | Reference |
|---|---|
| Role and permission matrix | `apps/platform/lib/permissions.ts`; `[AC-06]` |
| Auth and session controls | `apps/platform/lib/auth.ts`, `lib/session.ts`; `[B0]` §5.2 |
| Ticket and service-request workflows | `apps/platform/actions/tickets.ts`, `ticket-messages.ts`, `service-requests.ts` |
| Billing limitation | `[B0]` §6.2; `[AC-08]` §7 |
| Reports and CSV export | `apps/platform/actions/super-admin-reports.ts`, `super-admin-audit.ts` |
| Unavailable pages | `[B0]` §6.3; `[AC-06]` §5.1 |
| Cloud posture | `[B0]` §8; `[AC-05]`, `[AC-09]` |
| Test inventory | `[B0]` §10 |
| Risk register | `[AUDIT]` Part 11 |

`[B0]`, `[AC-05]`, `[AC-06]`, `[AC-08]`, `[AC-09]` refer to the evidence keys defined in `docs/academic/10_FINAL_REPORT_STRUCTURE.md`.

This outline was prepared from static inspection only. No build, test, migration, seed, installation, or deployment was executed for its preparation.
