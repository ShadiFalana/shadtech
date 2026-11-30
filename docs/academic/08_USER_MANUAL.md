# ShadTech — User Manual

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Baseline:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29)  
**Audience:** Students, demonstrators, and evaluators using the local academic build.

## Status vocabulary

| Label | Meaning |
|---|---|
| `Implemented` | The described step has a working source-traceable path. |
| `Partial` | The step works only in a limited form or is accompanied by a known gap. |
| `Missing` | No user-facing implementation was found. |
| `Unverified` | A configuration or runtime behaviour exists but was not verified in the baseline. |

This manual describes the current working tree only. It contains no secret values and no real credentials.

---

## 1. Access and portal map

The application runs locally during academic evaluation. The documented base URL is `http://localhost:3000`; **no public deployment URL is configured**. All paths below are appended to that base.

| Purpose | URL | Who may use it |
|---|---|---|
| Public marketing site | `/` | Everyone |
| Public service catalog | `/services`, `/solutions`, `/products`, `/industries`, `/pricing` | Everyone |
| Knowledge base and blog | `/knowledge`, `/blog` | Everyone |
| Contact, quote, consultation, assessment | `/contact`, `/request-quote`, `/book-consultation`, `/assessment` | Everyone |
| Configuration status | `/status` | Everyone — configuration readiness only, not live monitoring |
| Customer registration | `/auth/customer/register` | New customers |
| Privileged access request | `/auth/request-access` | Signed-in customers |
| Customer login | `/auth/customer/login` | `CUSTOMER` |
| Staff login | `/auth/staff/login` | `SUPPORT_AGENT`, `ADMIN`, `SUPER_ADMIN` |
| Admin login | `/auth/admin/login` | `ADMIN`, `SUPER_ADMIN` |
| Customer portal | `/dashboard` | `CUSTOMER` (see §7 limitation) |
| Support portal | `/support` | Support-capable staff |
| Admin portal | `/admin` | `ADMIN`, `SUPER_ADMIN`, and `CONTENT_MANAGER` where page-level permissions permit |
| Super-admin control center | `/super-admin` | `SUPER_ADMIN` only |
| Profile | `/profile` | Signed-in users |
| Forbidden / unauthorized | `/forbidden`, `/unauthorized` | Redirect targets |
| Password reset | `/auth/forgot-password`, `/auth/reset-password/[token]` | Signed-in or invited users as applicable |
| Two-factor step | `/auth/two-factor` | Accounts with 2FA enabled |

Legacy `/login` and `/register` redirect to `/auth/customer/login` and `/auth/customer/register`; they are not separate portals.

### 1.1 Demo data notice

In development, login pages may show a demo-credential panel when demo accounts exist. It is hidden in production and can be hidden explicitly with `SHOW_DEMO_CREDENTIALS=false`. Credential values are intentionally not reproduced in this manual. Many pages also display `DemoNotice` or `DemoBadge` when `demo_` records are present. Such records are for training only and must not be presented as verified customer data.

---

## 2. Customer user (`CUSTOMER`)

**Landing page:** `/dashboard` after `/auth/customer/login`.  
**Core permissions:** `portal.access`, `tickets.view`.

### 2.1 Create an account and sign in

1. Open `/auth/customer/register`.
2. Enter a name, email, and password of 8–128 characters.
3. After successful registration the application signs you in automatically and creates a customer profile.
4. Sign out, then sign in again at `/auth/customer/login` to confirm the account.

**Status:** `Implemented`. Email verification state is modelled; delivery behaviour is `Unverified` unless the configured webhook is operating.

### 2.2 View and manage tickets

1. Open `/dashboard/tickets` to list your tickets.
2. Choose **Create ticket** or open `/dashboard/tickets/new`.
3. Enter a subject (minimum 3 characters), description (minimum 5 characters), optional category, and priority.
4. Open a ticket to read the conversation and add a reply.
5. Internal notes are staff-only; a customer reply is always a normal public message.

**Status:** `Implemented` for create, read, and reply. Ticket deletion and message editing are `Missing`. Ticket attachments are `Partial`: URL/metadata references are modelled, but a complete binary upload flow was not traced.

### 2.3 Request a service

1. Open `/dashboard/services` or the public `/services` catalog.
2. Select an active service and submit the request form with an optional message.
3. Staff track the request through `PENDING → IN_PROGRESS → COMPLETED → CLOSED`.

**Status:** `Partial`. Customer submission works; the portal view is mostly status/list oriented and there is no general request editor.

### 2.4 Use live chat and the AI assistant

- `/dashboard/chat` sends and reads messages in your own chat session.
- `/dashboard/ai` provides the OpenRouter-backed assistant. Ask general questions about services or basic troubleshooting; for account-specific or unresolved issues, open a ticket.

**Status:** live chat `Implemented` within the current session model; AI `Partial` because provider availability is configuration-dependent and known caveats remain (§7).

### 2.5 Review business records

The following customer pages are available for review:

| Page | Content | Status |
|---|---|---|
| `/dashboard/appointments` | Appointments | `Partial` — models/pages exist; no create/update action traced |
| `/dashboard/assets` | Assets assigned to your profile | `Partial` — read-oriented |
| `/dashboard/contracts` | Contracts | `Partial` — read-oriented |
| `/dashboard/quotes` | Quotations | `Partial` — read-oriented |
| `/dashboard/invoices` | Invoice records | `Partial` — read-only |
| `/dashboard/payments` | Payment records | `Partial` — read-only; no real gateway |
| `/dashboard/subscriptions` | Subscription records | `Partial` — read-oriented |
| `/dashboard/knowledge` | Knowledge articles | `Implemented` for published content |
| `/dashboard/notifications` | Notification list with filters | `Partial` — mark-read works; settings unavailable |

### 2.6 Profile, locale, and notifications

1. Open `/profile` to update display name, contact details, avatar, and related profile fields.
2. Use `/dashboard/settings` for available workspace preferences.
3. At `/dashboard/notifications`, choose **All**, **Unread**, or **Read**, then use **Mark read** or **Mark all read**.

**Status:** profile update and notification read-state `Implemented`; notification preference/settings section `Missing`.

### 2.7 Request a privileged role

1. Sign in as a customer and open `/auth/request-access`.
2. Choose `ADMIN`, `SUPPORT_AGENT`, or `CONTENT_MANAGER` and add an optional note.
3. Only one pending/decided request per user is supported; a super-admin reviews it.

**Status:** `Partial` because approval to `CONTENT_MANAGER` does not currently enable login (§7).

---

## 3. Support agent user (`SUPPORT_AGENT`)

**Login:** `/auth/staff/login`.  
**Landing page:** `/support`.  
**Core permissions:** `portal.access`, `support.access`, `tickets.view`, `tickets.manage`, `customers.view`, `assets.manage`, `reports.view`.

### 3.1 Work the ticket queue

1. Open `/support` for the workspace overview.
2. Use `/support/triage`, `/support/my-queue`, `/support/urgent`, `/support/unassigned`, `/support/queues`, or `/support/tickets` to select work.
3. Open a ticket, claim it where available, reply, add an internal note if appropriate, and update status/priority.
4. Activity is recorded in the ticket activity log; relevant users receive notifications.

**Status:** `Implemented` for the main queue lifecycle. `requireRole()`/`isTicketStaff()` do not apply per-user override revocations, so the effective permission boundary is `Partial`.

### 3.2 Handle service requests and customers

- `/support/service-requests` shows submitted requests. Move a request only through the allowed transitions; invalid or conflicting transitions are rejected by the server.
- `/support/customers` and `/support/customers/[id]` show customer information within support views.
- `/support/appointments` shows appointments.

**Status:** service-request status handling `Implemented`; views are `Partial`. Customer hard-delete is `Missing`.

### 3.3 Chat, knowledge, AI, and reports

- `/support/chat` lists open chat sessions and sends replies; replying assigns the agent to the session.
- `/support/knowledge` browses knowledge articles.
- `/support/ai` provides the assistant workspace.
- `/support/reports` shows available report views.

**Status:** chat `Implemented`, AI `Partial`, reports `Partial`.

### 3.4 Unavailable support pages

The following render an explicit unavailable notice: `/support/conversations`, `/support/organizations`, `/support/saved-responses`, `/support/sla`. Do not demonstrate them as working features.

---

## 4. Administrator user (`ADMIN`)

**Login:** `/auth/admin/login`.  
**Landing page:** `/admin`.  
**Core permissions:** all permissions except `superAdmin.access` and `tenants.manage`.

### 4.1 Who an administrator can manage

An `ADMIN` holds `users.manage` from the role base and may manage ordinary accounts, including account requests at `/admin/account-requests`. The role-bound guard prevents an admin from modifying a `SUPER_ADMIN` target. Platform-level tenant and super-admin access remain excluded.

**Status:** `Implemented` with role-bound restrictions.

### 4.2 Service and catalog administration

1. Open `/admin/services` to create services and toggle activation.
2. Manage content at `/admin/blog`, `/admin/knowledge`, `/admin/faqs`, `/admin/testimonials`, `/admin/products`, `/admin/industries`, `/admin/solutions`, and `/admin/partners`.
3. Use `/admin/assets`, `/admin/cmdb`, `/admin/problems`, `/admin/changes`, and `/admin/sla` for operations modules.

**Status:** `Implemented` for the listed create/toggle/delete actions; several adjacent modules remain `Partial` or read-only.

### 4.3 Tickets, customers, and billing views

- `/admin/tickets` and `/admin/tickets/[id]` support status/priority updates and assignment.
- `/admin/customers`, `/admin/leads`, `/admin/contracts`, `/admin/quotations`, `/admin/subscriptions`, `/admin/invoices`, `/admin/payments`, and `/admin/expenses` are business views.
- `/admin/plans` supports plan creation and deactivation.

**Status:** ticket management `Implemented`; invoices, payments, quotations, contracts, and subscriptions are `Partial`/read-oriented. There is **no real payment gateway**, and no invoice/payment create, edit, capture, or refund action.

### 4.4 Settings, audit, and reports

- `/admin/settings`, `/admin/ai-settings`, `/admin/maintenance`, `/admin/integrations`, and `/admin/system-health` expose configuration surfaces.
- `/admin/audit-logs` shows audit history.
- `/admin/analytics` and `/admin/reports` show report views.

**Status:** settings/audit `Implemented` at the action level; report depth `Partial`; PDF export `Missing`, CSV export available in super-admin reports.

### 4.5 Unavailable admin pages

The following render an explicit unavailable notice: `/admin/categories`, `/admin/contacts`, `/admin/crm`, `/admin/employees`, `/admin/incidents`, `/admin/sales-pipeline`, `/admin/software-licenses`, `/admin/teams`.

---

## 5. Super administrator user (`SUPER_ADMIN`)

**Login:** `/auth/admin/login`.  
**Landing page:** `/super-admin`.  
**Permissions:** all fourteen permissions, including the role-bound `superAdmin.access`, `tenants.manage`, and `users.manage`.

### 5.1 Control center workflow

1. Sign in through `/auth/admin/login`; `canAccessLogin()` permits the admin portal and `dashboardForRole()` sends the session to `/super-admin`.
2. Use `/super-admin/users` and `/super-admin/users/[id]` for account lookup, status, password reset, role, verification, and session control.
3. Use `/super-admin/staff` and `/super-admin/customers` for staff and customer records.
4. Use `/super-admin/tenants` and `/super-admin/organization` for organization foundations, departments, locations, and activation.
5. Use `/super-admin/plans` and `/super-admin/subscriptions` for plans and subscriptions.
6. Use `/super-admin/services`, `/super-admin/content`, `/super-admin/tickets`, `/super-admin/audit`, `/super-admin/reports`, `/super-admin/security`, `/super-admin/settings`, `/super-admin/integrations`, and `/super-admin/files` for platform operations.

**Status:** `Implemented` for the listed control-center areas with the limitations in §5.3.

### 5.2 Roles and permissions screens

`/super-admin/roles` and `/super-admin/permissions` display the role matrix, comparison, and effective-permission panel. The per-user override editor appears only after targeting a user, for example `/super-admin/roles?userId=<user-id>`. It cannot target the viewer, and only a `SUPER_ADMIN` may submit overrides. `superAdmin.access`, `tenants.manage`, and `users.manage` cannot be overridden.

**Status:** `Partial`. These pages are not a standalone role-creation/role-deletion editor.

### 5.3 Safeguards and limits

- The last `SUPER_ADMIN` cannot be suspended/removed by the last-super-admin guard.
- A non-super-admin cannot modify a `SUPER_ADMIN` target.
- Billing/usage sections in `/super-admin/subscriptions` and `/super-admin/tenants` are limited (`Partial`).
- Organization-level tenancy is not modelled on business rows; customer-account isolation is the enforced boundary (`Missing` at database level).
- Revoke-one/revoke-all session controls are available; concurrent-session runtime behaviour is `Unverified`.

---

## 6. Content manager user (`CONTENT_MANAGER`)

**Intended landing page:** `/admin/blog`.  
**Base permissions:** `portal.access`, `admin.access`, `content.manage`, `reports.view`.

**Status: `Partial` / documented gap.** The role exists in `lib/permissions.ts` and maps to `/admin/blog`, but `canAccessLogin()` does not permit `customer`, `staff`, or `admin` login for `CONTENT_MANAGER`. Consequently, this role cannot be demonstrated through the provided login pages until the login policy is corrected or the account is assigned a supported role. Do not claim that content-manager login is complete.

---

## 7. Honest limitations to state during any walkthrough

### 7.1 Functionality

| Area | Limitation | Status |
|---|---|---|
| Payment gateway | No real gateway, capture, or refund flow | `Missing` |
| Invoices/payments | Read views only; no create/update/delete actions | `Partial` |
| PDF export | Not implemented; CSV export is available where implemented | `Missing` / `Partial` |
| Attachments | URL references; no complete binary upload pipeline | `Partial` |
| Ticket messages | No edit/delete | `Missing` |
| Appointments | Models/pages exist; no create/update action traced | `Partial` |
| Notification settings | Mark-read works; settings section unavailable | `Partial` |
| Organization tenancy | No `organizationId` on business records | `Missing` at database level |
| Content manager login | Role exists but no permitted login portal | `Partial` |
| RBAC overrides | `requireRole()` and `isTicketStaff()` bypass overrides | `Partial` |
| Customer dashboard guard | Profile existence is checked; role is not | `Partial` |
| Runtime concurrency | Scripts exist but were not run | `Unverified` |
| Production headers/build | Production CSP/HSTS and build success not verified | `Unverified` |

### 7.2 Explicit unavailable pages

- **Admin:** `/admin/categories`, `/admin/contacts`, `/admin/crm`, `/admin/employees`, `/admin/incidents`, `/admin/sales-pipeline`, `/admin/software-licenses`, `/admin/teams`
- **Customer:** `/dashboard/faq`, `/dashboard/messages`, `/dashboard/projects`, `/dashboard/security`
- **Support:** `/support/conversations`, `/support/organizations`, `/support/saved-responses`, `/support/sla`
- **Additional limited surfaces:** `/super-admin/roles`, `/super-admin/permissions`, billing/usage sections in `/super-admin/subscriptions` and `/super-admin/tenants`, notification settings in `/dashboard/notifications`, and `/auth/invitation`.

### 7.3 Demonstration integrity

- The `/status` page is configuration readiness, not live uptime telemetry.
- Demo markers identify training data; do not present `demo_` records as real customers or transactions.
- Do not display or circulate credential values. Use a locally provisioned development account and hide the demo panel where appropriate.
- No online deployment link exists. All URLs in this manual are local development routes.
- External services (OpenRouter, UploadThing, webhooks, payment, SMS, WhatsApp, RMM, monitoring) are environment-driven declarations; their live health is `Unverified`.

---

## 8. Quick task reference

| Task | Route | Status |
|---|---|---|
| Register a customer | `/auth/customer/register` | `Implemented` |
| Sign in by role | `/auth/customer/login`, `/auth/staff/login`, `/auth/admin/login` | `Implemented` |
| Create a ticket | `/dashboard/tickets/new` | `Implemented` |
| Reply to a ticket | Ticket detail page in dashboard/support/admin | `Implemented` |
| Request a service | `/dashboard/services` | `Partial` |
| Work the support queue | `/support/triage`, `/support/my-queue` | `Implemented` |
| Update service-request status | `/support/service-requests`, `/admin/service-requests` | `Implemented` |
| Manage catalog/content | `/admin/services`, `/admin/blog`, `/admin/knowledge` | `Implemented` |
| Review account requests | `/admin/account-requests` | `Implemented` |
| Manage platform users/sessions | `/super-admin/users` | `Implemented` |
| Export a report | `/super-admin/reports` | `Partial` — CSV only |
| Mark notifications read | `/dashboard/notifications` | `Partial` |
| Pay an invoice | `/dashboard/payments` | `Missing` |
| Export a PDF | Not available | `Missing` |
| Sign in as content manager | Not available | `Partial` / gap |

This manual was prepared from static source inspection and the Phase 0 baseline. No build, test, migration, seed, deployment, or database operation was executed for its preparation.
