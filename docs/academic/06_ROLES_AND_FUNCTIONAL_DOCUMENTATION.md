# ShadTech — Roles and Functional Documentation

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Baseline:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29)  
**Source of truth:** current working tree, principally `apps/platform`; older reports and the legacy `backend` / `apps/web` stacks are historical evidence only.

## Status vocabulary

| Label | Meaning in this document |
|---|---|
| `Implemented` | A source-traceable UI/action/model path exists in the current working tree. |
| `Partial` | Some steps work, but important paths are read-only, guarded incompletely, or limited by placeholders. |
| `Missing` | No implementation was found for the stated capability. |
| `Unverified` | Code exists, but runtime behaviour (production headers, concurrency, provider health, deployment) was not verified under the baseline constraints. |

No secret values are reproduced. Environment-variable names only are used.

---

## 1. Purpose and scope

This document describes the five ShadTech roles, the permission model in `apps/platform/lib/permissions.ts`, and the fourteen functional workflows required for academic review. It deliberately separates what the working tree implements from what is proposed, partial, unavailable, or unverified. It is a functional description, not a production-readiness claim: the baseline records the cloud gate as `PARTIAL / NO-GO` and no public URL as configured.

---

## 2. Role model and permissions

### 2.1 Roles

`apps/platform/lib/permissions.ts:1-6` defines:

- `SUPER_ADMIN`
- `ADMIN`
- `SUPPORT_AGENT`
- `CONTENT_MANAGER`
- `CUSTOMER`

`normaliseRole()` defaults any null, unknown, or unrecognised value to `CUSTOMER` (`permissions.ts:67-69`).

### 2.2 Permission catalogue and role matrix

The fourteen permissions are declared in `permissions.ts:8-39`. The table below reflects `permissionsByRole` in `permissions.ts:41-60`.

| Permission | SUPER_ADMIN | ADMIN | SUPPORT_AGENT | CONTENT_MANAGER | CUSTOMER |
|---|---:|---:|---:|---:|---:|
| `portal.access` | Yes | Yes | Yes | Yes | Yes |
| `support.access` | Yes | Yes | Yes | No | No |
| `admin.access` | Yes | Yes | No | Yes | No |
| `superAdmin.access` | Yes | No | No | No | No |
| `tickets.view` | Yes | Yes | Yes | No | Yes |
| `tickets.manage` | Yes | Yes | Yes | No | No |
| `customers.view` | Yes | Yes | Yes | No | No |
| `content.manage` | Yes | Yes | No | Yes | No |
| `assets.manage` | Yes | Yes | Yes | No | No |
| `reports.view` | Yes | Yes | Yes | Yes | No |
| `settings.manage` | Yes | Yes | No | No | No |
| `users.manage` | Yes | Yes | No | No | No |
| `tenants.manage` | Yes | No | No | No | No |
| `audit.view` | Yes | Yes | No | No | No |

Summary:

| Role | Effective base permissions | Intended landing page | Login route |
|---|---|---|---|
| `SUPER_ADMIN` | All 14 permissions | `/super-admin` | `/auth/admin/login` |
| `ADMIN` | 12 permissions; excludes `superAdmin.access` and `tenants.manage` | `/admin` | `/auth/admin/login` |
| `SUPPORT_AGENT` | 7 permissions: portal, support, tickets view/manage, customers view, assets manage, reports view | `/support` | `/auth/staff/login` |
| `CONTENT_MANAGER` | 4 permissions: portal, admin, content manage, reports view | `/admin/blog` (`dashboardForRole`) | **No permitted login portal** (`Partial` / gap) |
| `CUSTOMER` | 2 permissions: portal, tickets view | `/dashboard` | `/auth/customer/login` |

### 2.3 Overrides and role-bound protections

`effectivePermissions()` and `hasPermission()` (`permissions.ts:100-128`) compute:

```text
effective permissions = role base permissions + valid granted permissions - valid revoked permissions
```

Rules (`permissions.ts:89-98`, `130-148`):

- `superAdmin.access`, `tenants.manage`, and `users.manage` are **role-bound**. Per-user override arrays cannot grant or revoke them.
- Only known permission identifiers are accepted as overrides.
- `ADMIN` cannot inherit platform control through a crafted override submission.
- `canSuspendSuperAdmin()` prevents removal/suspension of the last `SUPER_ADMIN` (`permissions.ts:134-140`).
- `canModifySuperAdminTarget()` prevents a non-super-admin from changing a `SUPER_ADMIN` account (`permissions.ts:157-163`).

Override UI is available only on the per-user panels at `/super-admin/roles` and `/super-admin/permissions`; the assignment form requires a `?userId=` target, cannot target the viewer, and is limited to a `SUPER_ADMIN` actor (`app/super-admin/roles/page.tsx:31-72`, `app/super-admin/permissions/page.tsx:31-72`). These pages show role matrices and per-user overrides; they are **not** a general-purpose role editor (`Partial`).

### 2.4 Login eligibility gap

`canAccessLogin()` (`permissions.ts:180-185`) permits:

- `customer` login: `CUSTOMER` only;
- `admin` login: `SUPER_ADMIN` and `ADMIN`;
- `staff` login: `SUPPORT_AGENT`, `ADMIN`, and `SUPER_ADMIN`.

`CONTENT_MANAGER` is permitted none of the three login types even though it holds `admin.access` and maps to `/admin/blog` in `dashboardForRole()`. **Status: `Partial` / identified gap.** A `CONTENT_MANAGER` account cannot enter the application through the provided login pages until the login policy or portal mapping is corrected. This must not be described as a working content-manager workflow.

---

## 3. Authorization enforcement points

### 3.1 Implemented guards

| Area | Guard | Evidence | Status |
|---|---|---|---|
| `/super-admin` | `requireControlCenterAccess()` / control-center permission checks | `app/super-admin/layout.tsx`, `lib/super-admin.ts` | `Implemented` |
| `/admin` | `requirePermission("admin.access", "admin")` | `app/admin/layout.tsx` | `Implemented` |
| `/support` | `requirePermission("support.access", "staff")` | `app/support/layout.tsx` | `Implemented` |
| `/dashboard` | `requireCustomerProfile()` | `app/dashboard/layout.tsx` | `Partial` — profile existence only; no role check |
| `/profile` | `requireAuth()` | `app/profile` / `lib/session.ts:58-62` | `Implemented` but boundary differs from `/dashboard` |
| Per-request account state | `getSession()` re-reads role, status, and override arrays | `lib/session.ts:22-55` | `Implemented` |
| Route proxy | Cookie-presence redirect, real `307` for unauthenticated navigation | `proxy.ts` | `Implemented` for unauthenticated redirects only |

The proxy does **not** validate session validity or role; layout guards remain authoritative (`PHASE_0_BASELINE.md` §5.2).

### 3.2 Known residual authorization gaps

| Finding | Description | Status |
|---|---|---|
| `requireRole()` / `isTicketStaff()` | Use `hasRole()` only; per-user overrides are not applied (`lib/session.ts:64-69`, `lib/tenant-access.ts:21-27`). Revoking `tickets.manage` does not block every role-gated path. | `Partial` |
| Customer dashboard boundary | `/dashboard` requires a `CustomerProfile`, which is created for new users; it does not check that the session role is `CUSTOMER`. | `Partial` |
| `CONTENT_MANAGER` login | Role exists and maps to `/admin/blog`, but `canAccessLogin()` allows no login portal. | `Partial` |
| `trustedOrigins` | No explicit Better Auth `trustedOrigins` configuration was found. | `Unverified` |
| Organization tenancy | No business table carries `organizationId`; enforced boundary is the customer account via `lib/tenant-access.ts`. | `Missing` at database level; `Partial` in application predicates |
| Authenticated-but-forbidden responses | Historical audit records soft redirects rather than uniform HTTP 403 semantics. | `Partial` |

Runtime HTTP security headers, production CSP/HSTS, and concurrency behaviour remain `Unverified` under the read-only baseline.

---

## 4. Functional workflows

### 4.1 Registration

**Status: `Implemented` for customers; `Partial` for privileged access requests.**

1. A visitor registers at `/auth/customer/register`. Email/password validation enforces 8–128 characters (`lib/auth.ts:52-58`).
2. Better Auth creates the user and signs the user in automatically; `CustomerProfile` creation follows user creation (`lib/auth.ts:165-175`).
3. Email verification state is modelled and a `/auth/verify-email` route exists; outbound delivery configuration is not evidenced beyond the password-reset webhook.
4. A signed-in `CUSTOMER` may submit one privileged role request at `/auth/request-access` for `ADMIN`, `SUPPORT_AGENT`, or `CONTENT_MANAGER` (`actions/account-requests.ts:10-63`).
5. Review uses `requirePermission("users.manage", "admin")`, a Serializable transaction, conditional claim, role update, `EmployeeProfile` upsert, session deletion for the applicant, and audit logging (`actions/account-requests.ts:65-164`). Only a `SUPER_ADMIN` may approve a privileged staff role.
6. **Limitation:** an approved `CONTENT_MANAGER` still has no permitted login portal (§2.4).

Legacy `/login` and `/register` redirect to the customer equivalents; they are not separate registration systems.

### 4.2 Login

**Status: `Implemented`; password reset is `Partial` unless its webhook is configured.**

- Role-specific pages: `/auth/customer/login`, `/auth/staff/login`, `/auth/admin/login`.
- `completeLoginAction()` checks `canAccessLogin()` for the expected portal. On mismatch it signs out only the presented session; other devices remain independent (`actions/auth.ts:10-28`).
- `dashboardForRole()` routes the session to the role landing page (`permissions.ts:165-178`).
- Better Auth supplies email/password authentication, 2FA plugin support, rate rules, and DB-backed sessions (`lib/auth.ts`).
- Password reset uses a one-hour token and a webhook; production fails closed when the webhook is unconfigured. Environment-variable names: `PASSWORD_RESET_WEBHOOK_URL`, `PASSWORD_RESET_WEBHOOK_TOKEN`.
- Better Auth rate rules in the baseline: global 100/60s, sign-in and sign-up 5/60s, reset and verification 3/3600s.

### 4.3 Session management

**Status: `Implemented` statically; runtime concurrency `Unverified`.**

- DB `Session` rows use unique tokens; baseline session lifetime is 7 days with 1-day refresh.
- Cookies are `httpOnly`, `sameSite: lax`, prefixed `shadtech`, and secure in production.
- `getSession()` re-reads the authoritative user row on every request; suspended or inactive users lose access immediately.
- Existing controls include revoke one session, revoke all sessions, password reset invalidation, role/status/email/permission-change invalidation, suspension, and bulk restore (`actions/super-admin-user-control.ts`, `actions/super-admin-entity-control.ts`, `actions/admin-users.ts`).
- The concurrent-session regression script exists (`scripts/security/concurrent-sessions.test.ts`) but was not run in the baseline.

### 4.4 Customer management

**Status: `Implemented` for read/update and administrative controls; `Partial` for deletion and tenancy.**

- `CustomerProfile` is 1:1 with `User` and holds contact, locale, theme, company, and address fields (`prisma/schema.prisma`).
- Customers edit their own profile and avatar at `/profile` and `/dashboard/settings` (`actions/profile.ts`).
- Support, admin, and super-admin portals list and inspect customer records; super-admin can update profiles, set status, and revoke sessions (`actions/super-admin-entity-control.ts`).
- No standalone customer hard-delete action was found.
- Organization-level isolation is not available; customer-level ownership predicates exist in `lib/tenant-access.ts`.

### 4.5 Service management

**Status: `Implemented` for service and catalog administration; `Partial` for the full service-request lifecycle.**

- Public catalog: `/services`, `/solutions`, `/products`, `/industries`, `/pricing`.
- Admin actions create services and toggle activation (`actions/admin-services.ts:16-50`).
- Super-admin actions create, update, toggle, and delete services and service categories (`actions/super-admin-services.ts:218-448`).
- Content entities (blog, knowledge, FAQ, testimonials, partners, clients, industries, products, solutions) have CRUD actions under `actions/admin-*.ts`.
- Service deletion is available at super-admin level; admin-level deletion was not traced.

### 4.6 Service requests

**Status: `Partial`.**

1. A signed-in customer selects an active service and submits an optional message from `/dashboard/services`; `requestService()` creates a `ServiceRequest` tied to the customer profile and service (`actions/services.ts:13-37`).
2. Staff/admin view requests at `/support/service-requests` and `/admin/service-requests`.
3. `updateServiceRequestStatus()` enforces the states `PENDING`, `IN_PROGRESS`, `COMPLETED`, `CLOSED` and legal transitions using a conditional `updateMany`, audit write, and path revalidation (`actions/service-requests.ts:13-98`).
4. **Limitations:** the UI is primarily list/status oriented; no general edit/delete workflow was found. The `ServiceRequest.status` column is a plain string rather than an enum.

### 4.7 Support tickets

**Status: `Implemented` for the core lifecycle; attachments `Partial`; ticket deletion `Missing`.**

1. Customer creates a ticket at `/dashboard/tickets/new`: subject (minimum 3 characters), description (minimum 5), optional priority/category. A unique `ST-...` number is generated with bounded retry on uniqueness conflicts (`actions/tickets.ts:11-76`).
2. A `TicketActivityLog` row records creation; notifications are created only after the ticket row is committed.
3. Customers read only tickets owned by their `CustomerProfile`; ticket staff (`SUPER_ADMIN`, `ADMIN`, `SUPPORT_AGENT`) may read the queue (`lib/tenant-access.ts:49-61`).
4. Replies are created through `replyTicket()`: internal notes are staff-only, customers pass ownership checks, and both activity logs and notifications follow the committed message (`actions/ticket-messages.ts:17-79`).
5. Staff/admin assignment, claim, status, and priority updates exist (`actions/admin-tickets.ts`, `actions/support-queue.ts`, `actions/super-admin-tickets.ts`).
6. Ticket messages have no edit/delete action. Attachments are URL/metadata references; a complete binary upload pipeline was not traced (`actions/ticket-attachments.ts`).

### 4.8 Messaging

**Status: `Partial`.**

- Live chat actions exist for send, list, reply, and fetch (`actions/live-chat.ts:34-145`). Customers are scoped to their own `ChatSession`; staff roles list open sessions and reply.
- Customer UI: `/dashboard/chat`. Staff UI: `/support/chat`.
- Ticket conversations are handled through ticket replies (§4.7), not the live-chat model.
- `/dashboard/messages` and `/support/conversations` render `UnavailablePage`; generic mailbox workflows are `Missing`.
- External delivery channels are env-configured integration declarations, not verified operating channels.

### 4.9 Notifications

**Status: `Partial`.**

- `Notification` rows are system-created for ticket and other workspace events (`lib/notifications.ts`, `lib/notification-events.ts`).
- Users can filter all/unread/read and mark one or all notifications as read at `/dashboard/notifications` and admin notification views (`actions/notifications.ts:13-33`).
- Notification preference/settings UI is unavailable; only read-state operations are implemented.
- Delivery through SMS, WhatsApp, or email webhooks is `Unverified` and depends on environment configuration.

### 4.10 Subscriptions

**Status: `Implemented` for administrative plan/subscription control; `Partial` for customer-facing depth.**

- `SubscriptionPlan` and `Subscription` models are present (`prisma/schema.prisma`).
- Admin can create and deactivate plans (`actions/admin-plans.ts:19-55`).
- Super-admin can create, update, toggle, and delete plans; create, update, and cancel subscriptions (`actions/super-admin.ts:228-485`).
- Customers have a read-oriented subscription view at `/dashboard/subscriptions`.
- Billing/usage sections in `/super-admin/subscriptions` and `/super-admin/tenants` are limited.
- No payment execution is coupled to subscription creation.

### 4.11 Invoices and payments

**Status: read views `Partial`; mutations and gateway `Missing`.**

- `Invoice`, `Payment`, `Quotation`, and `Contract` models and list/detail pages exist (`/dashboard/invoices`, `/dashboard/payments`, `/admin/invoices`, `/admin/payments`, `/admin/quotations`, `/admin/contracts`).
- No invoice/payment create, update, delete, capture, or refund action was found in the current action set.
- No real payment gateway is configured. `PAYMENT_WEBHOOK_SECRET` is an environment-variable name only; provider credentials are not present in the working tree.
- Do not describe invoices as payment-capable or payments as processed.

### 4.12 AI assistant

**Status: `Partial` / implemented with declared caveats.**

- `/api/ai/chat` calls OpenRouter via `fetch`, with a system prompt that asks for short, plain-text, bilingual guidance and recommends tickets for unresolved issues (`app/api/ai/chat/route.ts:24-35`).
- Signed-in exchanges may be persisted in `AIConversation` / `AIMessage`; guests are rate-limited through `AIRateLimit`, and generic answers may be cached in `AICachedAnswer` (`route.ts:123-220`).
- Environment-variable names: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`.
- Known caveats from the baseline: no explicit request byte cap, public toggle fails open on DB error, global cache is plaintext, and prompt delimiters are absent. Provider health is `Unverified`.
- The assistant must not be presented as having repaired equipment or accessed a customer machine.

### 4.13 Dashboards

**Status: `Implemented` for the four portals; customer guard `Partial`.**

| Portal | Purpose | Main route |
|---|---|---|
| Customer | Tickets, services, business records, AI, notifications, profile | `/dashboard` |
| Support | Queue, triage, tickets, customers, chat, service requests, reports | `/support` |
| Admin | Catalog, content, customers, operations, system, reports | `/admin` |
| Super Admin | Users, staff, tenants, plans, audit, reports, security, settings | `/super-admin` |

Dashboard data is DB-backed and scoped where the ownership predicates are applied. The `/dashboard` profile-only guard and content-manager admin exposure are residual gaps (§3.2). The public `/status` page reports configuration readiness, **not** live uptime telemetry.

### 4.14 Reports

**Status: `Partial`.**

- `actions/super-admin-reports.ts` computes server-side aggregates and charts for date ranges and sections (users, customers, staff, tickets, services, admin, security, all).
- `exportSuperAdminReport()` emits CSV with an audit entry and a generated filename (`super-admin-reports.ts:443-473`). Audit-log CSV export also exists (`actions/super-admin-audit.ts`).
- PDF export is `Missing`; no fake PDF generation was found.
- Support and admin report depth varies by portal and is not equivalent to the control-center report set.

---

## 5. Unavailable, partial, and demonstration surfaces

### 5.1 Explicit unavailable pages

These sixteen routes render `UnavailablePage` in the current tree (`PHASE_0_BASELINE.md` §6.3):

| Portal | Routes |
|---|---|
| Admin | `/admin/categories`, `/admin/contacts`, `/admin/crm`, `/admin/employees`, `/admin/incidents`, `/admin/sales-pipeline`, `/admin/software-licenses`, `/admin/teams` |
| Customer | `/dashboard/faq`, `/dashboard/messages`, `/dashboard/projects`, `/dashboard/security` |
| Support | `/support/conversations`, `/support/organizations`, `/support/saved-responses`, `/support/sla` |

These are honest placeholders, not hidden or simulated functionality.

### 5.2 Additional limited surfaces

| Surface | Actual state | Status |
|---|---|---|
| `/super-admin/roles`, `/super-admin/permissions` | Role matrix and per-user override form with `?userId=`; no standalone role editor | `Partial` |
| `/super-admin/subscriptions`, `/super-admin/tenants` | Billing/usage sections limited | `Partial` |
| `/dashboard/notifications` | Mark-read operations available; notification settings section unavailable | `Partial` |
| `/auth/invitation` | Unavailable invitation copy | `Partial` |
| Ticket attachments | URL/metadata references; binary pipeline incomplete | `Partial` |
| Appointments | Models and pages exist; no create/update action traced | `Partial` |
| CMDB/CRM/ITSM | Some actions exist; CI relations, tasks, workflows, opportunities, and pipeline remain read-oriented | `Partial` |

### 5.3 Demonstration markers

`DemoNotice` appears in many pages, `DemoBadge` in super-admin tables, and `demo_` identifier detection is used to show warnings (`PHASE_0_BASELINE.md` §6.4). These markers are data-driven, not mock business logic. The seed can reintroduce demo data in development and must never be run against a verified or production database. The login-page demo credential panel is development-only and is additionally hidden when demo accounts are absent or `SHOW_DEMO_CREDENTIALS=false`; credential values are intentionally not reproduced here.

---

## 6. Evidence index

| Topic | Primary evidence |
|---|---|
| Role/permission definitions | `apps/platform/lib/permissions.ts` |
| Session re-read and guards | `apps/platform/lib/session.ts` |
| Customer ownership predicates | `apps/platform/lib/tenant-access.ts` |
| Login routing | `apps/platform/actions/auth.ts`, `apps/platform/app/auth/**` |
| Registration and approvals | `apps/platform/actions/account-requests.ts` |
| Tickets and messages | `apps/platform/actions/tickets.ts`, `ticket-messages.ts`, `admin-tickets.ts`, `support-queue.ts` |
| Services and service requests | `apps/platform/actions/services.ts`, `service-requests.ts`, `admin-services.ts`, `super-admin-services.ts` |
| Billing | `apps/platform/actions/admin-plans.ts`, `super-admin.ts`; read pages under `dashboard` and `admin` |
| AI | `apps/platform/app/api/ai/chat/route.ts` |
| Reports and audit export | `apps/platform/actions/super-admin-reports.ts`, `super-admin-audit.ts` |
| Baseline status and gaps | `docs/execution/PHASE_0_BASELINE.md` §§5–7, §11 |
| Academic audit cross-check | `docs/audits/SHADTECH_CLOUD_ACADEMIC_AUDIT_2026-11-29.md` Parts 3, 4, 5, 7 |

This document was prepared from static source inspection. It records no runtime verification, deployment, migration, seed, build, or test execution.
