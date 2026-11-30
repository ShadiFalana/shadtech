# ShadTech — Database Design (Active Platform Schema)

**Document:** `03_DATABASE_DESIGN.md`  
**Date:** 2026-11-29  
**Status:** As-built description of the active schema, plus a separately labelled list of **proposed, not applied** improvements  
**Primary source of truth:** `apps/platform/prisma/schema.prisma`  
**Baseline evidence:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29)  
**Explicitly excluded as truth:** `backend/prisma/schema.prisma` (legacy NestJS stack), `apps/web`, root legacy reports  

> Method: static read-only inspection of the active Prisma schema and Phase 0 baseline. No database query, migration, seed, build, test, install, deployment, or state-changing Git action was performed. No secret value is reproduced; the only connection setting recorded is the environment-variable **name** `DATABASE_URL`.

---

## 1. Scope and Phase 0 evidence

| Item | Value | Evidence |
|---|---:|---|
| Active application | `apps/platform` | Phase 0 §3.1 |
| Database provider | `postgresql` | `schema.prisma:5-7` |
| Connection setting | `DATABASE_URL` (**name only**; value not inspected) | `schema.prisma:7`; Phase 0 §8 |
| Prisma ORM | 6.19.3 | Phase 0 §4 |
| Client generator | `prisma-client-js` | `schema.prisma:1-3` |
| Models | **63** | Phase 0 §5.1 / §7 |
| Enums | **15** | Phase 0 §5.1 / §7 |
| `@relation` occurrences | **76** (58 FK-bearing sides with `onDelete` + 18 annotation-only inverse sides) | Phase 0 §7; `schema.prisma` |
| `onDelete` clauses | **58** (one per FK-bearing relation side) | Phase 0 §7 |
| `@@index` declarations | **53** | Phase 0 §7 |
| `@@unique` declarations | **2** (composite) | Phase 0 §7 |
| Field-level `@unique` declarations | **22** | `schema.prisma` |
| Migration SQL files | 10 | Phase 0 §7 |
| `CREATE TABLE` / `CREATE TYPE` in migrations | 63 / 15 | Phase 0 §7 |

The design is a single PostgreSQL database consumed directly by the Next.js platform through Prisma. It is **not** a multi-service data mesh: Better Auth uses the same Prisma client and the same `User`/`Account`/`Session` tables as application code (Phase 0 §4 and §5.2).

---

## 2. Keys, constraints, and deletion behaviour

### 2.1 Primary keys

- All **63** models use a single-column `String id @id`.
- **57** IDs use `@default(cuid())`.
- **6** IDs have no schema-level default and are supplied by the caller / Better Auth / rate-limit keying: `User`, `Account`, `Session`, `Verification`, `TwoFactor`, `AIRateLimit`.

No composite primary keys exist. No numeric/serial primary keys exist.

### 2.2 Unique constraints

- **22 field-level `@unique` constraints**, including `User.email`, `Session.token`, `CustomerProfile.userId`, `AccountRequest.userId`, `EmployeeProfile.userId`, slugs (`ServiceCategory`, `Service`, `SubscriptionPlan`, `KnowledgeArticle`, `Solution`, `ProductCategory`, `Product`, `Industry`, `BlogPost`), `Organization.slug`, `SystemSetting.key`, `AICachedAnswer.questionKey`, `Asset.assetTag`, `SupportTicket.ticketNumber`, `Invoice.number`, `Quotation.number`, `Contract.number`.
- **2 composite `@@unique` constraints**:
  - `Account`: `[providerId, accountId]` (migration `20261128120000_account_provider_identity_unique`, Phase 0 §7.1).
  - `OrganizationMembership`: `[organizationId, userId]` (prevents duplicate membership of the same user in the same organization).

### 2.3 Foreign keys and deletion distribution

There are **58 FK-bearing relation sides** in the active schema (Phase 0 reports 58 `onDelete` clauses and 76 total `@relation` occurrences).

| `onDelete` behaviour | Count | Meaning in this schema |
|---|---:|---|
| `Cascade` | **28** | Child rows are deleted with the parent (e.g. `User → Session`, `CustomerProfile → Invoice`, `SupportTicket → TicketMessage`). |
| `SetNull` | **29** | The optional FK scalar is cleared; the child row survives (e.g. `User → AuditLog.actorId`, `Service → SupportTicket.serviceId`). |
| `Restrict` | **1** | Deletion of the parent is blocked: `Subscription.planId → SubscriptionPlan.id` only. |

All `SetNull` targets are nullable FK scalars. The only `Restrict` is the plan-to-subscription guard. No `NoAction` or `SetDefault` clause is declared.

### 2.4 Cascade chains worth noting

- `User` → `CustomerProfile` → `SupportTicket` / `ServiceRequest` / `Subscription` / `Invoice` / `Contract`; `Invoice` → `Payment`. A user deletion can therefore remove ticket history and financial records.
- `User` → `Account`, `Session`, `TwoFactor`, `Notification`, `OrganizationMembership`, `TicketMessage` (author), `EmployeeProfile`, `AccountRequest` (applicant).
- `Organization` → `OrganizationMembership`, `Location`, `Department`.
- `SupportTicket` → `TicketMessage`, `TicketAttachment`, `TicketActivityLog`.
- `AIConversation` → `AIMessage`; `ChatSession` → `ChatMessage`; `Asset` → `AssetHistory`; `ITAssessment` → `ITAssessmentAnswer`; `CIRelation` → both `ConfigurationItem` ends.

These chains are the main blast-radius concern recorded in Phase 0 §7.2.

---

## 3. Model descriptions grouped by domain

The 63 models below are partitioned so every active model appears exactly once. "Owner" describes the practical data-ownership boundary in the current application, not an implemented tenant key.

### 3.1 Identity, authentication, and account control

| Model | Description | Owner / boundary |
|---|---|---|
| `User` | Central identity row (`email` unique, `role`, `status`, `grantedPermissions`, `revokedPermissions`, `twoFactorEnabled`). No `tenantId`/`organizationId`. | Self via Better Auth sessions; platform staff manage roles/status. |
| `Account` | Better Auth provider/password credentials; `@@unique([providerId, accountId])`. | User-keyed (`userId`). |
| `Session` | DB-backed Better Auth session with `token` unique and `expiresAt`. | User-keyed; 7-day expiry per Phase 0 §5.2. |
| `Verification` | One-time verification/reset identifier/value rows; no user FK, keyed by `identifier`. | Keyed by identifier, not a user FK. |
| `TwoFactor` | TOTP secret, backup codes, lockout counters; user FK with `Cascade`. | User-keyed. |
| `AccountRequest` | Role-upgrade application with applicant + optional reviewer FKs, `AccountRequestStatus`. | Applicant-owned; reviewer is staff. |
| `EmployeeProfile` | One-to-one optional staff profile (`title`, `department`, `phone`, `bio`). | User-keyed; `department` is a **string**, not a `Department` FK. |

### 3.2 Customer portal

| Model | Description | Owner / boundary |
|---|---|---|
| `CustomerProfile` | One-to-one optional customer record; contact fields plus `Locale` and `Theme` preferences. This is the **only enforced record-ownership key** today (`lib/tenant-access.ts`). | User-keyed; downstream business rows point here. |

### 3.3 Service catalogue and intake

| Model | Description | Owner / boundary |
|---|---|---|
| `ServiceCategory` | Catalogue grouping with unique `slug`, ordering and activation flags. | Globally managed catalogue. |
| `Service` | Service definition with arrays (`benefits`, `features`, `process`), price/currency, activation flags, optional category FK. | Globally managed catalogue. |
| `ServiceRequest` | Customer request joined to a `Service`; plain `String status` default `PENDING`. | `CustomerProfile`-owned. |

### 3.4 Support and ticketing

| Model | Description | Owner / boundary |
|---|---|---|
| `SupportTicket` | Core ticket: optional globally unique `ticketNumber`, `TicketStatus`, `TicketPriority`, customer/assignee/service FKs, resolution timestamps. | `CustomerProfile`-owned; staff see all tickets. |
| `TicketMessage` | Message body plus `isInternal` flag; author FK is required and cascades. | Ticket + user; internal visibility must be application-enforced. |
| `TicketAttachment` | File metadata and URL; `uploadedBy` is a **plain scalar without FK**. | Ticket-scoped; uploader is unenforced. |
| `TicketActivityLog` | Actor/action/details trail; `actorId` is a **plain scalar without FK**. | Ticket-scoped; actor is unenforced. |

### 3.5 Subscriptions, billing, and commercial operations

| Model | Description | Owner / boundary |
|---|---|---|
| `SubscriptionPlan` | Plan catalogue, monthly/yearly prices, feature array, limits. Deletion is `Restrict`ed while subscriptions exist. | Globally managed catalogue. |
| `Subscription` | Customer-to-plan link with `SubscriptionStatus`, `BillingPeriod`, renewal flags. | `CustomerProfile`-owned. |
| `Invoice` | Globally unique `number`, amount/currency, `InvoiceStatus`, dates, optional subscription link. | `CustomerProfile`-owned. |
| `Payment` | Invoice payment attempt with `PaymentStatus`, method and reference. | Invoice-owned. |
| `Quotation` | Globally unique `number`, total, status, validity; optional customer FK (`SetNull`). | `CustomerProfile`-owned when linked. |
| `Contract` | Globally unique `number`, `ContractStatus`, value/currency, dates; required customer FK (`Cascade`). | `CustomerProfile`-owned. |
| `Appointment` | Customer + optional assignee, time window, `AppointmentStatus`, location/notes. | `CustomerProfile`-owned when linked. |
| `Expense` | Internal expense with `ExpenseStatus`, amount/currency, date, optional recorder FK. | Staff/internal; recorder is a user FK. |

### 3.6 Content, catalogue, and marketing

| Model | Description | Owner / boundary |
|---|---|---|
| `FAQ` | Question/answer, category, ordering, activation. | Globally managed content. |
| `Testimonial` | Customer quote, rating, avatar URL, ordering. | Globally managed content. |
| `ContactMessage` | Public contact intake with read flag. | Staff-inbox data; no user FK. |
| `Announcement` | Time-bounded site announcement. | Globally managed content. |
| `SystemSetting` | Singleton-style key/value setting (`key` unique). | Platform configuration. |
| `BlogPost` | Slug-unique article, author FK (`SetNull`), publish state. | Author attribution; publication is staff-managed. |
| `KnowledgeArticle` | Slug-unique help article, tags array, author FK, publish state. | Author attribution; publication is staff-managed. |
| `Solution` | Slug-unique solution page content. | Globally managed content. |
| `ProductCategory` | Slug-unique product grouping. | Globally managed catalogue. |
| `Product` | Slug-unique product, specifications array, optional category FK. | Globally managed catalogue. |
| `Industry` | Slug-unique industry page with challenge/solution arrays. | Globally managed content. |
| `Partner` | Partner logo/site/category with ordering. | Globally managed content. |
| `Client` | Client logo/site with ordering. | Globally managed content. |

### 3.7 Notifications and AI

| Model | Description | Owner / boundary |
|---|---|---|
| `Notification` | User inbox message with `userId` FK and read flag. | User-keyed (`ownsUserRecord`). |
| `AIConversation` | Optional-user conversation title/timestamps. | User-keyed when linked; anonymous when `userId` is null. |
| `AIMessage` | Role/content message in a conversation; conversation FK cascades. | Conversation-owned. |
| `AICachedAnswer` | Reusable answer keyed by unique `questionKey`; explicitly stored **without user identity** (schema comment). | Shared cache, not user-owned. |
| `AIRateLimit` | Fixed-window counter with `expiresAt`; ID is caller-supplied (salted hash per schema comment). | Anonymous/keyed counter, not user-owned. |

### 3.8 Audit

| Model | Description | Owner / boundary |
|---|---|---|
| `AuditLog` | Actor FK (`SetNull`), action, entity/id, details, IP, timestamp. Indexed by actor and time. | Append-only platform audit; actor link is voided, not the log row, when a user is deleted. |

### 3.9 Multi-tenancy foundation (foundation only, not enforcing isolation)

| Model | Description | Owner / boundary |
|---|---|---|
| `Organization` | Tenant-like entity with unique `slug`, optional domain, activation flag. | No business records reference it. |
| `OrganizationMembership` | Join table `Organization ↔ User` with role string and composite unique `(organizationId, userId)`. | Only place (with `Location`/`Department`) that carries `organizationId`. |
| `Location` | Organization-linked location name/address; **no leading index on `organizationId`**. | Organization foundation only. |
| `Department` | Organization-linked department name; **no leading index on `organizationId`**. | Organization foundation only. |

### 3.10 IT asset management

| Model | Description | Owner / boundary |
|---|---|---|
| `Asset` | Globally unique `assetTag`, `AssetStatus`, purchase/warranty data, optional assignee and customer FKs (`SetNull`), free-text `location`. | `CustomerProfile`-owned when linked; assignee is staff. |
| `AssetHistory` | Action/details row with actor as a **plain scalar** (no FK). | Asset-owned; actor unenforced. |

### 3.11 CMDB

| Model | Description | Owner / boundary |
|---|---|---|
| `ConfigurationItem` | CI name/type/status, optional owner FK, free-text location. | Optional user ownership; no org key. |
| `CIRelation` | Directed graph edge with two required FKs to `ConfigurationItem` (`FromCI`, `ToCI`), both `Cascade`. | CI-owned; self-relation with two named sides. |

### 3.12 ITSM operations

| Model | Description | Owner / boundary |
|---|---|---|
| `Problem` | Problem record, root cause/workaround, plain-string status/priority, optional creator FK. | Staff/internal. |
| `ChangeRequest` | Risk/status strings, implementation/rollback plans, schedule, optional creator FK. | Staff/internal. |
| `Release` | Standalone release version/status/schedule; no relations. | Staff/internal. |
| `SLAPolicy` | Response/resolution minutes, business-hours flag; no relations to tickets. | Global policy table; currently unlinked. |

### 3.13 CRM and sales

| Model | Description | Owner / boundary |
|---|---|---|
| `Lead` | Contact/source/status strings with optional owner FK. | Staff-owned via `ownerId`; no tenant key. |
| `Opportunity` | Name/value/stage, optional owner and customer FKs. | Staff-owned + optional `CustomerProfile` link. |
| `ITAssessment` | Customer intake score/summary with optional customer FK and answer children. | `CustomerProfile`-owned when linked. |
| `ITAssessmentAnswer` | Question/answer row belonging to one assessment (`Cascade`). | Assessment-owned. |

### 3.14 Project and task management

| Model | Description | Owner / boundary |
|---|---|---|
| `Project` | Name/status/dates with optional owner FK and task children. | Staff-owned via `ownerId`. |
| `Task` | Title/status/priority/due date, optional project FK and optional assignee FK. | Project- or user-keyed; both nullable. |

### 3.15 Live chat

| Model | Description | Owner / boundary |
|---|---|---|
| `ChatSession` | Optional customer and agent FKs, plain-string status. | `CustomerProfile`-owned when linked; agent is staff. |
| `ChatMessage` | Body with required session FK and optional sender FK. | Session-owned; sender link may be cleared. |

### 3.16 Automation

| Model | Description | Owner / boundary |
|---|---|---|
| `Workflow` | Trigger/conditions/actions strings and enable flag; no relations. | Platform configuration. |

---

## 4. Relationships and foreign keys

Notation used below:

- `parent → child` reads "parent is referenced by the child's FK scalar".
- **Required** child FK means each child has exactly one parent (`1`).
- **Optional** child FK means each child has zero or one parent (`0..1`) and deleting the parent performs `SetNull`.
- `UK` marks a unique FK scalar, producing a one-to-one relation.
- `Indexed?` reports whether the FK scalar leads an index/unique in the active schema (Phase 0 §7.1); **No** values are the 21 unindexed relation scalars discussed in §8.

### 4.1 Identity and customer

| # | Parent → Child | FK scalar on child | Child → Parent | On delete | Indexed? |
|---:|---|---|---|---|---|
| 1 | `User → AccountRequest` (applicant) | `userId` (`UK`) | `1` | Cascade | Yes |
| 2 | `User → AccountRequest` (reviewer) | `reviewedById` | `0..1` | SetNull | Yes |
| 3 | `User → Account` | `userId` | `1` | Cascade | Yes |
| 4 | `User → Session` | `userId` | `1` | Cascade | Yes |
| 5 | `User → TwoFactor` | `userId` | `1` | Cascade | Yes |
| 6 | `User → CustomerProfile` | `userId` (`UK`) | `1` | Cascade | Yes |
| 7 | `User → EmployeeProfile` | `userId` (`UK`) | `1` | Cascade | Yes |
| 8 | `User → Notification` | `userId` | `1` | Cascade | Yes |
| 9 | `User → AIConversation` | `userId` | `0..1` | SetNull | Yes |
| 10 | `User → AuditLog` (actor) | `actorId` | `0..1` | SetNull | Yes |

### 4.2 Services and support

| # | Parent → Child | FK scalar on child | Child → Parent | On delete | Indexed? |
|---:|---|---|---|---|---|
| 11 | `ServiceCategory → Service` | `categoryId` | `0..1` | SetNull | Yes |
| 12 | `CustomerProfile → ServiceRequest` | `customerId` | `1` | Cascade | Yes |
| 13 | `Service → ServiceRequest` | `serviceId` | `1` | Cascade | Yes |
| 14 | `CustomerProfile → SupportTicket` | `customerId` | `1` | Cascade | Yes |
| 15 | `User → SupportTicket` (assignee) | `assignedToId` | `0..1` | SetNull | Yes |
| 16 | `Service → SupportTicket` | `serviceId` | `0..1` | SetNull | Yes |
| 17 | `SupportTicket → TicketMessage` | `ticketId` | `1` | Cascade | Yes |
| 18 | `User → TicketMessage` (author) | `authorId` | `1` | Cascade | **No** |
| 19 | `SupportTicket → TicketAttachment` | `ticketId` | `1` | Cascade | Yes |
| 20 | `SupportTicket → TicketActivityLog` | `ticketId` | `1` | Cascade | Yes |

### 4.3 Billing and commercial records

| # | Parent → Child | FK scalar on child | Child → Parent | On delete | Indexed? |
|---:|---|---|---|---|---|
| 21 | `CustomerProfile → Subscription` | `customerId` | `1` | Cascade | Yes |
| 22 | `SubscriptionPlan → Subscription` | `planId` | `1` | **Restrict** | Yes |
| 23 | `CustomerProfile → Invoice` | `customerId` | `1` | Cascade | Yes |
| 24 | `Subscription → Invoice` | `subscriptionId` | `0..1` | SetNull | **No** |
| 25 | `Invoice → Payment` | `invoiceId` | `1` | Cascade | Yes |
| 26 | `CustomerProfile → Quotation` | `customerId` | `0..1` | SetNull | **No** |
| 27 | `CustomerProfile → Contract` | `customerId` | `1` | Cascade | Yes |
| 28 | `CustomerProfile → Appointment` | `customerId` | `0..1` | SetNull | Yes |
| 29 | `User → Appointment` (assignee) | `assigneeId` | `0..1` | SetNull | Yes |
| 30 | `User → Expense` (recorder) | `recordedById` | `0..1` | SetNull | **No** |

### 4.4 Tenancy foundation, assets, CMDB, ITSM

| # | Parent → Child | FK scalar on child | Child → Parent | On delete | Indexed? |
|---:|---|---|---|---|---|
| 31 | `Organization → OrganizationMembership` | `organizationId` | `1` | Cascade | Yes (composite UK) |
| 32 | `User → OrganizationMembership` | `userId` | `1` | Cascade | Yes |
| 33 | `Organization → Location` | `organizationId` | `1` | Cascade | **No** |
| 34 | `Organization → Department` | `organizationId` | `1` | Cascade | **No** |
| 35 | `User → Asset` (assignee) | `assignedUserId` | `0..1` | SetNull | **No** |
| 36 | `CustomerProfile → Asset` | `customerId` | `0..1` | SetNull | **No** |
| 37 | `Asset → AssetHistory` | `assetId` | `1` | Cascade | Yes |
| 38 | `User → ConfigurationItem` (owner) | `ownerId` | `0..1` | SetNull | **No** |
| 39 | `ConfigurationItem → CIRelation` (`FromCI`) | `fromId` | `1` | Cascade | Yes |
| 40 | `ConfigurationItem → CIRelation` (`ToCI`) | `toId` | `1` | Cascade | Yes |
| 41 | `User → Problem` (creator) | `createdById` | `0..1` | SetNull | **No** |
| 42 | `User → ChangeRequest` (creator) | `createdById` | `0..1` | SetNull | **No** |

### 4.5 CRM, projects, knowledge, chat, assessment, blog

| # | Parent → Child | FK scalar on child | Child → Parent | On delete | Indexed? |
|---:|---|---|---|---|---|
| 43 | `User → Lead` (owner) | `ownerId` | `0..1` | SetNull | **No** |
| 44 | `User → Opportunity` (owner) | `ownerId` | `0..1` | SetNull | **No** |
| 45 | `CustomerProfile → Opportunity` | `customerId` | `0..1` | SetNull | **No** |
| 46 | `User → Project` (owner) | `ownerId` | `0..1` | SetNull | **No** |
| 47 | `Project → Task` | `projectId` | `0..1` | SetNull | **No** |
| 48 | `User → Task` (assignee) | `assigneeId` | `0..1` | SetNull | **No** |
| 49 | `User → KnowledgeArticle` (author) | `authorId` | `0..1` | SetNull | **No** |
| 50 | `CustomerProfile → ChatSession` | `customerId` | `0..1` | SetNull | **No** |
| 51 | `User → ChatSession` (agent) | `agentId` | `0..1` | SetNull | **No** |
| 52 | `ChatSession → ChatMessage` | `sessionId` | `1` | Cascade | Yes |
| 53 | `User → ChatMessage` (sender) | `senderId` | `0..1` | SetNull | **No** |
| 54 | `CustomerProfile → ITAssessment` | `customerId` | `0..1` | SetNull | Yes |
| 55 | `ITAssessment → ITAssessmentAnswer` | `assessmentId` | `1` | Cascade | Yes |
| 56 | `User → BlogPost` (author) | `authorId` | `0..1` | SetNull | Yes |
| 57 | `ProductCategory → Product` | `categoryId` | `0..1` | SetNull | Yes |
| 58 | `AIConversation → AIMessage` | `conversationId` | `1` | Cascade | Yes |

Named Prisma relations (used where a model has multiple relations to the same target) are: `AccountRequestApplicant`, `AccountRequestReviewer`, `AssignedTickets`, `AssignedAssets`, `OwnedCIs`, `CreatedProblems`, `CreatedChanges`, `OwnedLeads`, `OwnedOpportunities`, `OwnedProjects`, `AssignedTasks`, `AuthoredArticles`, `AgentChats`, `SentChatMessages`, `AppointmentAssignees`, `ExpenseRecorder`, `FromCI`, `ToCI`.

---

## 5. Enums

All **15** enums in the active schema:

| Enum | Values | Used by |
|---|---|---|
| `Role` | `SUPER_ADMIN`, `ADMIN`, `SUPPORT_AGENT`, `CONTENT_MANAGER`, `CUSTOMER` | `User.role`, `AccountRequest.requestedRole` |
| `AccountRequestStatus` | `PENDING`, `APPROVED`, `REJECTED` | `AccountRequest.status` |
| `TicketStatus` | `OPEN`, `IN_PROGRESS`, `WAITING_FOR_CUSTOMER`, `RESOLVED`, `CLOSED` | `SupportTicket.status` |
| `TicketPriority` | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` | `SupportTicket.priority` |
| `SubscriptionStatus` | `ACTIVE`, `CANCELLED`, `EXPIRED`, `PAST_DUE`, `TRIALING` | `Subscription.status` |
| `BillingPeriod` | `MONTHLY`, `YEARLY` | `Subscription.period` |
| `InvoiceStatus` | `DRAFT`, `PENDING`, `PAID`, `OVERDUE`, `CANCELLED` | `Invoice.status` |
| `PaymentStatus` | `PENDING`, `SUCCESS`, `FAILED`, `REFUNDED` | `Payment.status` |
| `Locale` | `EN`, `AR` | `CustomerProfile.locale` |
| `Theme` | `LIGHT`, `DARK`, `SYSTEM` | `CustomerProfile.theme` |
| `ContractStatus` | `DRAFT`, `ACTIVE`, `EXPIRED`, `TERMINATED` | `Contract.status` |
| `AppointmentStatus` | `SCHEDULED`, `COMPLETED`, `CANCELLED` | `Appointment.status` |
| `UserStatus` | `ACTIVE`, `SUSPENDED` | `User.status` |
| `ExpenseStatus` | `PENDING`, `APPROVED`, `PAID`, `REJECTED` | `Expense.status` |
| `AssetStatus` | `REQUESTED`, `ORDERED`, `RECEIVED`, `IN_USE`, `UNDER_MAINTENANCE`, `RETIRED`, `DISPOSED` | `Asset.status` |

Several status-like columns are deliberately **not** enums in the active schema and are plain `String` with defaults: `ServiceRequest.status` (`PENDING`), `Problem.status` (`OPEN`), `Problem.priority` (`MEDIUM`), `ChangeRequest.status` (`DRAFT`), `ChangeRequest.risk` (`LOW`), `Release.status` (`PLANNED`), `Lead.status` (`NEW`), `Opportunity.stage` (`NEW_LEAD`), `Project.status` (`ACTIVE`), `Task.status` (`TODO`), `Task.priority` (`MEDIUM`), `ChatSession.status` (`OPEN`), `Quotation.status` (`DRAFT`), `ConfigurationItem.status` (`ACTIVE`), `OrganizationMembership.role` (`MEMBER`).

---

## 6. Important indexes

There are **53 `@@index` declarations**. The most important groups are:

| Domain | Indexed columns |
|---|---|
| Identity / auth | `AccountRequest(status, reviewedById)`, `Account(userId)`, `Session(userId)`, `Verification(identifier)`, `TwoFactor(secret, userId)` |
| Services / support | `Service(categoryId, isActive)`, `ServiceRequest(customerId, serviceId)`, `SupportTicket(customerId, assignedToId, serviceId, status, priority)`, `TicketMessage(ticketId)`, `TicketAttachment(ticketId)`, `TicketActivityLog(ticketId)` |
| Billing / commercial | `Subscription(customerId, planId)`, `Invoice(customerId)`, `Payment(invoiceId)`, `Contract(customerId, status)`, `Appointment(customerId, assigneeId, startsAt)`, `Expense(status, expenseDate)` |
| Tenancy foundation | `OrganizationMembership(userId)` plus composite unique `(organizationId, userId)`; **none on `Location.organizationId` or `Department.organizationId`** |
| Assets / CMDB | `Asset(status, type)`, `AssetHistory(assetId)`, `CIRelation(fromId, toId)` |
| Notifications / AI / audit | `Notification(userId, isRead)`, `AIConversation(userId)`, `AIMessage(conversationId)`, `AICachedAnswer(createdAt)`, `AIRateLimit(expiresAt)`, `AuditLog(actorId, createdAt)` |
| Content / CRM / chat | `FAQ(category)`, `ContactMessage(isRead)`, `KnowledgeArticle(authorId, isPublished)`, `BlogPost(authorId, isPublished)`, `Product(categoryId, isActive)`, `ITAssessment(customerId)`, `ITAssessmentAnswer(assessmentId)`, `ChatMessage(sessionId)` |

Unique indexes also serve as access paths: `User.email`, `CustomerProfile.userId`, `Organization.slug`, `Asset.assetTag`, all slugs, `ticketNumber`, `number` on invoice/quotation/contract, and the two composite uniques in §2.2.

---

## 7. Data ownership and authorization boundaries

### 7.1 Tenant facts (Phase 0 §7.1)

| Fact | Value |
|---|---:|
| `tenantId` occurrences in active schema | **0** |
| `organizationId` occurrences | **7**, confined to `OrganizationMembership`, `Location`, `Department` (field + relation + unique/index lines) |
| Models with no direct organization/tenant key | **60 of 63** |
| Models with an `organizationId` field | **3 of 63** |

`Organization` exists as a tenancy **foundation**, but no ticket, invoice, asset, subscription, contract, appointment, lead, or chat row carries an organization key. Phase 0 §5.3 explicitly records that organization-level tenant isolation is **not supported** by the current business schema, and §6.3 records `/support/organizations` as an unavailable page.

### 7.2 The boundary that is actually enforced

`apps/platform/lib/tenant-access.ts` states the rule: because business records have no organization key, the enforced boundary is the **customer account (`CustomerProfile`)**. Its pure helpers are:

| Helper | Rule |
|---|---|
| `isTicketStaff(role)` / `TICKET_STAFF_ROLES` | `SUPER_ADMIN`, `ADMIN`, `SUPPORT_AGENT` may see every ticket. |
| `ownsCustomerRecord(profileId, recordCustomerId)` | Customer may touch a record only when the IDs match. |
| `ownsUserRecord(userId, recordUserId)` | User-keyed records (notification, AI chat) are self-owned. |
| `canReadTicket(...)` | Staff see all; customers only their own `customerId`. |
| `canManageTicket(role)` / `isAssignableTicketStaff(role)` | Status, priority, and assignment are staff-only. |
| `customerRecordWhere(profileId, id)` | Prisma `where` fragment combining `id` **and** `customerId` to prevent id-swap reads. |

Every customer-facing read/write must pass through these predicates; comparing IDs inline is explicitly discouraged by the helper's own documentation. The database supplies referential integrity, **not** tenant isolation: an id-only `findUnique` on a ticket or invoice would bypass the boundary unless the caller also applies the customer filter.

### 7.3 Ownership matrix

| Data class | Models | Effective owner | Notes |
|---|---|---|---|
| Self / user-keyed | `Account`, `Session`, `TwoFactor`, `Notification`, `AIConversation` (when linked), `EmployeeProfile`, `AccountRequest` (applicant) | The `User` | Better Auth owns credential/session tables; authorization re-reads role/status/permission overrides per request (Phase 0 §5.2). |
| Customer-keyed business data | `ServiceRequest`, `SupportTicket`, `Subscription`, `Invoice`, `Contract`, `Quotation`, `Appointment`, `ITAssessment`, `Opportunity` (when linked), `Asset` (when linked), `ChatSession` (when linked) | `CustomerProfile` | This is the only implemented record-level boundary. Nullable links (`SetNull`) create "unowned" rows that staff must treat as internal. |
| Ticket child data | `TicketMessage`, `TicketAttachment`, `TicketActivityLog`, `ChatMessage` | Ticket / session | Access must be derived from the parent; `isInternal` messages and audit details need staff-only filtering. |
| Global catalogue / content | `ServiceCategory`, `Service`, `SubscriptionPlan`, `FAQ`, `Testimonial`, `BlogPost`, `KnowledgeArticle`, `Solution`, `ProductCategory`, `Product`, `Industry`, `Partner`, `Client`, `Announcement`, `SystemSetting`, `SLAPolicy`, `Workflow`, `Release` | Platform staff | No per-customer or per-organization partition. |
| Internal operations | `Problem`, `ChangeRequest`, `Project`, `Task`, `Lead`, `Expense`, `AuditLog`, `AICachedAnswer`, `AIRateLimit`, `Verification` | Staff / platform | Actor fields on `AuditLog`, `Expense` and several historical rows are FKs or plain scalars; read restrictions are application-level. |
| Organization foundation | `Organization`, `OrganizationMembership`, `Location`, `Department` | Organization (structural only) | Membership does not grant row-level access to any business model. |

### 7.4 Role and permission interaction

`User.role` (`Role`) and `User.status` (`UserStatus`) are authoritative in the database, with `grantedPermissions` / `revokedPermissions` applied by `lib/permissions.ts` / `lib/session.ts` (Phase 0 §5.2-5.3). The database has no row-level security policy and no permission table; permissions are string arrays on `User`. Phase 0 also records that `requireRole()` uses `hasRole()` only and does not apply per-user overrides — a known authorization gap, not a database constraint.

---

## 8. Drift and integrity observations

All items below are **documented facts or risks**, not changes made by this document.

1. **Schema/migration drift on permission arrays.** Migration `20261127114654_user_account_controls` creates the permission arrays as nullable `TEXT[] DEFAULT ARRAY[]::TEXT[]`, while `schema.prisma` declares non-nullable `String[] @default([])` for `User.grantedPermissions` and `User.revokedPermissions` (Phase 0 §7.2). A migrate-deploy comparison, not a `db push`, is required to reconcile this.
2. **Missing organization indexes.** `Location.organizationId` and `Department.organizationId` have no leading `@@index`, despite being required FKs from `Organization` (Phase 0 §7.1).
3. **21 unindexed relation scalar fields across 17 models.** Verified list: `TicketMessage.authorId`, `Invoice.subscriptionId`, `Location.organizationId`, `Department.organizationId`, `Asset.assignedUserId`, `Asset.customerId`, `ConfigurationItem.ownerId`, `Problem.createdById`, `ChangeRequest.createdById`, `Lead.ownerId`, `Opportunity.ownerId`, `Opportunity.customerId`, `Project.ownerId`, `Task.projectId`, `Task.assigneeId`, `KnowledgeArticle.authorId`, `ChatSession.customerId`, `ChatSession.agentId`, `ChatMessage.senderId`, `Quotation.customerId`, `Expense.recordedById`.
4. **Global uniqueness on business numbers.** `SupportTicket.ticketNumber`, `Invoice.number`, `Quotation.number`, `Contract.number`, and `Asset.assetTag` are globally unique. With no tenant/organization key, uniqueness cannot be scoped per tenant; two organizations cannot reuse a number (Phase 0 §7.2).
5. **Cascade / orphan risks.** `User` and `CustomerProfile` cascades can delete ticket threads and financial records (§2.4). Conversely, `SetNull` on optional links leaves historical rows with no owner (for example an invoice without a subscription, an asset without a customer, a chat session without a customer). Three actor/uploader columns are plain scalars with no FK — `TicketAttachment.uploadedBy`, `TicketActivityLog.actorId`, `AssetHistory.actorId` — so referential integrity does not constrain them (Phase 0 §7.2).
6. **Tenancy absent from business tables.** 60 of 63 models have no organization/tenant key; the only enforced boundary is `CustomerProfile` via `lib/tenant-access.ts` (§7).
7. **Uncommitted schema/migrations.** Phase 0 §2 and §7.2 record the schema and three migration directories as uncommitted user work that must be preserved; 10 migration SQL files are present and no state-changing action was taken for this document.
8. **Status fields are weakly typed.** Many workflow states are free `String` columns with defaults rather than enums/check constraints (§5), allowing values outside the intended vocabulary.
9. **Seed risk (context only, not executed).** Phase 0 §7.3 notes `ALLOW_DEMO_SEED=true` overrides the production guard and unscoped `deleteMany({})` calls exist in the seed. No seed was run.

---

## 9. Proposed improvements — proposals only, **not applied**

No schema file, migration, seed, database, or Git state was changed. The following are options for a separately approved phase. Per Phase 0 §12, major architectural change work (especially organization-level tenancy or data migration) must stop and wait for a decision.

1. **Introduce a real tenant key deliberately.** Add `organizationId` to business models that require isolation, index every FK, and enforce scoping in both Prisma queries and a central access layer. Define how existing rows are backfilled before any code relies on it. Do not present this proposed key as existing in the current ER diagram.
2. **Scope business numbers.** Replace global `@unique` on ticket/invoice/quotation/contract numbers and asset tags with composite uniqueness including the tenant key, while keeping a separate globally unique external reference if integration contracts require one.
3. **Reconcile permission-array drift.** Align the migration's nullability/default with the Prisma schema in an reviewed migration; verify existing rows before applying a `NOT NULL` constraint.
4. **Add the 21 missing leading indexes**, prioritizing `Location.organizationId`, `Department.organizationId`, then hot-path filters `TicketMessage.authorId`, `Asset.customerId`, `Task.assigneeId`, and `ChatSession.customerId`.
5. **Reduce cascade blast radius.** Consider replacing `Cascade` from `User`/`CustomerProfile` to business and financial records with `SetNull` or explicit soft-delete/archive flows; keep `Restrict` on `Subscription.planId`; define retention for tickets and invoices before deletion is allowed.
6. **Close orphan references.** Add FKs for `TicketAttachment.uploadedBy`, `TicketActivityLog.actorId`, and `AssetHistory.actorId`, or document them as intentionally immutable snapshots and enforce allowed values in application code.
7. **Strengthen state vocabularies.** Convert repeated `String` status/priority/stage fields into enums or checked lookup tables, with an explicit migration path for existing values.
8. **Formalize ownership rules in the data layer.** Extend `lib/tenant-access.ts` patterns to every customer-keyed model, and prefer `customerRecordWhere(id, customerId)`-style compound filters over id-only reads.
9. **Operational hardening (separate approval).** Add migration/schema drift checks to CI, explicit connection pooling/`directUrl` review, and a tested backup/restore policy (Phase 0 §8 records none today).

---

## 10. Traceability

- Active schema: `apps/platform/prisma/schema.prisma` (lines cited above where useful).
- Baseline: `docs/execution/PHASE_0_BASELINE.md` — §3 (active app), §4 (stack), §5.1 (counts), §5.2-5.3 (auth/authorization), §7 (database baseline, drift, seed), §8 (environment/deployment), §11-12 (known issues and change control).
- Tenant boundary: `apps/platform/lib/tenant-access.ts` (pure ownership predicates; `customerRecordWhere`).
- Companion diagram: `docs/academic/04_ER_DIAGRAM.md`.
