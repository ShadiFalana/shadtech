# ShadTech — Entity Relationship Diagram

**Document:** `04_ER_DIAGRAM.md`  
**Date:** 2026-11-29  
**Source:** **Derived from `apps/platform/prisma/schema.prisma` on 2026-11-29.**  
**Supporting baseline:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29, §7)  
**Excluded as truth:** `backend/prisma/schema.prisma` (legacy NestJS stack) and legacy report packs.

This diagram contains only models, fields, relations, and deletion rules that exist in the active schema. It is an as-built representation: **no proposed tenant key is shown as existing**. The active schema has **0** `tenantId` occurrences; `organizationId` appears only in `OrganizationMembership`, `Location`, and `Department`. The only record-ownership boundary enforced in code is `CustomerProfile` via `apps/platform/lib/tenant-access.ts`.

---

## 1. Legend

| Symbol / marker | Meaning |
|---|---|
| `||` | Exactly one entity of this side per entity on the other side. |
| `o|` / `|o` | Zero or one (right side / left side notation). Used for nullable FKs and optional one-to-one links. |
| `o{` / `}o` | Zero or more (right side / left side notation). Used for the many side of a relation. |
| `\|{` / `}\|` | One or more (not used in this schema; included for completeness). |
| `PK` | Primary key. All 63 models have a single `String id` PK. |
| `FK` | Foreign-key scalar on the child entity. |
| `UK` | Unique key (field-level `@unique` or part of a composite `@@unique`). |
| Relationship label | `FK scalar` followed by the Prisma `onDelete` action (`CASCADE`, `SET NULL`, `RESTRICT`). |
| Enum type name (e.g. `Role`, `TicketStatus`) | A named enum from the active schema; plain `String` fields are shown as `String`. |

Cardinalities are read from left to right. Example: `USER ||--o{ SUPPORT_TICKET` means each ticket has exactly one user on that relation, and each user has zero or more tickets. `USER |o--o{ SUPPORT_TICKET` means the user link is optional on each ticket (`SET NULL` on user deletion).

Only selected fields are listed per entity. All `createdAt` / `updatedAt` fields, most descriptive columns, and most plain-string status fields are omitted from the diagram for readability; they remain in `03_DATABASE_DESIGN.md`.

---

## 2. Mermaid `erDiagram`

```mermaid
erDiagram
    %% ============ Identity, authentication, account control ============
    USER {
        String id PK
        String email UK
        Role role
        UserStatus status
    }
    ACCOUNT_REQUEST {
        String id PK
        String userId FK
        AccountRequestStatus status
        String reviewedById FK
    }
    ACCOUNT {
        String id PK
        String userId FK
        String providerId
        String accountId
    }
    SESSION {
        String id PK
        String userId FK
        DateTime expiresAt
    }
    VERIFICATION {
        String id PK
        String identifier
    }
    TWO_FACTOR {
        String id PK
        String userId FK
    }
    EMPLOYEE_PROFILE {
        String id PK
        String userId FK
        String department
    }

    %% ============ Customer ============
    CUSTOMER_PROFILE {
        String id PK
        String userId FK
        Locale locale
        Theme theme
    }

    %% ============ Services ============
    SERVICE_CATEGORY {
        String id PK
        String slug UK
    }
    SERVICE {
        String id PK
        String categoryId FK
        String slug UK
    }
    SERVICE_REQUEST {
        String id PK
        String customerId FK
        String serviceId FK
    }

    %% ============ Support ============
    SUPPORT_TICKET {
        String id PK
        String ticketNumber UK
        String customerId FK
        String assignedToId FK
        String serviceId FK
        TicketStatus status
        TicketPriority priority
    }
    TICKET_MESSAGE {
        String id PK
        String ticketId FK
        String authorId FK
        Boolean isInternal
    }
    TICKET_ATTACHMENT {
        String id PK
        String ticketId FK
    }
    TICKET_ACTIVITY_LOG {
        String id PK
        String ticketId FK
    }
    NOTIFICATION {
        String id PK
        String userId FK
        Boolean isRead
    }

    %% ============ Subscriptions, billing and commercial operations ============
    SUBSCRIPTION_PLAN {
        String id PK
        String slug UK
    }
    SUBSCRIPTION {
        String id PK
        String customerId FK
        String planId FK
        SubscriptionStatus status
        BillingPeriod period
    }
    INVOICE {
        String id PK
        String number UK
        String customerId FK
        String subscriptionId FK
        InvoiceStatus status
    }
    PAYMENT {
        String id PK
        String invoiceId FK
        PaymentStatus status
    }
    QUOTATION {
        String id PK
        String number UK
        String customerId FK
    }
    CONTRACT {
        String id PK
        String number UK
        String customerId FK
        ContractStatus status
    }
    APPOINTMENT {
        String id PK
        String customerId FK
        String assigneeId FK
        DateTime startsAt
        AppointmentStatus status
    }
    EXPENSE {
        String id PK
        String recordedById FK
        ExpenseStatus status
    }

    %% ============ Content and marketing ============
    FAQ {
        String id PK
        String category
    }
    TESTIMONIAL {
        String id PK
    }
    CONTACT_MESSAGE {
        String id PK
        Boolean isRead
    }
    ANNOUNCEMENT {
        String id PK
        Boolean isActive
    }
    SYSTEM_SETTING {
        String id PK
        String key UK
    }
    BLOG_POST {
        String id PK
        String slug UK
        String authorId FK
    }
    KNOWLEDGE_ARTICLE {
        String id PK
        String slug UK
        String authorId FK
    }
    SOLUTION {
        String id PK
        String slug UK
    }
    PRODUCT_CATEGORY {
        String id PK
        String slug UK
    }
    PRODUCT {
        String id PK
        String categoryId FK
        String slug UK
    }
    INDUSTRY {
        String id PK
        String slug UK
    }
    PARTNER {
        String id PK
    }
    CLIENT {
        String id PK
    }

    %% ============ AI and audit ============
    AI_CONVERSATION {
        String id PK
        String userId FK
    }
    AI_MESSAGE {
        String id PK
        String conversationId FK
    }
    AI_CACHED_ANSWER {
        String id PK
        String questionKey UK
    }
    AI_RATE_LIMIT {
        String id PK
        DateTime expiresAt
    }
    AUDIT_LOG {
        String id PK
        String actorId FK
        DateTime createdAt
    }

    %% ============ Organization foundation (no business records reference it) ============
    ORGANIZATION {
        String id PK
        String slug UK
    }
    ORGANIZATION_MEMBERSHIP {
        String id PK
        String organizationId FK
        String userId FK
    }
    LOCATION {
        String id PK
        String organizationId FK
    }
    DEPARTMENT {
        String id PK
        String organizationId FK
    }

    %% ============ IT asset management and CMDB ============
    ASSET {
        String id PK
        String assetTag UK
        String assignedUserId FK
        String customerId FK
        AssetStatus status
    }
    ASSET_HISTORY {
        String id PK
        String assetId FK
    }
    CONFIGURATION_ITEM {
        String id PK
        String ownerId FK
    }
    CI_RELATION {
        String id PK
        String fromId FK
        String toId FK
    }

    %% ============ ITSM operations ============
    PROBLEM {
        String id PK
        String createdById FK
    }
    CHANGE_REQUEST {
        String id PK
        String createdById FK
    }
    RELEASE {
        String id PK
        String version
    }
    SLA_POLICY {
        String id PK
    }

    %% ============ CRM, projects, knowledge, chat, assessment, automation ============
    LEAD {
        String id PK
        String ownerId FK
    }
    OPPORTUNITY {
        String id PK
        String ownerId FK
        String customerId FK
    }
    PROJECT {
        String id PK
        String ownerId FK
    }
    TASK {
        String id PK
        String projectId FK
        String assigneeId FK
    }
    CHAT_SESSION {
        String id PK
        String customerId FK
        String agentId FK
    }
    CHAT_MESSAGE {
        String id PK
        String sessionId FK
        String senderId FK
    }
    IT_ASSESSMENT {
        String id PK
        String customerId FK
    }
    IT_ASSESSMENT_ANSWER {
        String id PK
        String assessmentId FK
    }
    WORKFLOW {
        String id PK
    }

    %% ============ Identity and customer relations ============
    USER ||--o| ACCOUNT_REQUEST : "userId applicant CASCADE"
    USER |o--o{ ACCOUNT_REQUEST : "reviewedById SET NULL"
    USER ||--o{ ACCOUNT : "userId CASCADE"
    USER ||--o{ SESSION : "userId CASCADE"
    USER ||--o{ TWO_FACTOR : "userId CASCADE"
    USER ||--o| CUSTOMER_PROFILE : "userId CASCADE"
    USER ||--o| EMPLOYEE_PROFILE : "userId CASCADE"
    USER ||--o{ NOTIFICATION : "userId CASCADE"
    USER |o--o{ AI_CONVERSATION : "userId SET NULL"
    USER |o--o{ AUDIT_LOG : "actorId SET NULL"

    %% ============ Services and support relations ============
    SERVICE_CATEGORY |o--o{ SERVICE : "categoryId SET NULL"
    CUSTOMER_PROFILE ||--o{ SERVICE_REQUEST : "customerId CASCADE"
    SERVICE ||--o{ SERVICE_REQUEST : "serviceId CASCADE"
    CUSTOMER_PROFILE ||--o{ SUPPORT_TICKET : "customerId CASCADE"
    USER |o--o{ SUPPORT_TICKET : "assignedToId SET NULL"
    SERVICE |o--o{ SUPPORT_TICKET : "serviceId SET NULL"
    SUPPORT_TICKET ||--o{ TICKET_MESSAGE : "ticketId CASCADE"
    USER ||--o{ TICKET_MESSAGE : "authorId CASCADE"
    SUPPORT_TICKET ||--o{ TICKET_ATTACHMENT : "ticketId CASCADE"
    SUPPORT_TICKET ||--o{ TICKET_ACTIVITY_LOG : "ticketId CASCADE"

    %% ============ Billing and commercial relations ============
    CUSTOMER_PROFILE ||--o{ SUBSCRIPTION : "customerId CASCADE"
    SUBSCRIPTION_PLAN ||--o{ SUBSCRIPTION : "planId RESTRICT"
    CUSTOMER_PROFILE ||--o{ INVOICE : "customerId CASCADE"
    SUBSCRIPTION |o--o{ INVOICE : "subscriptionId SET NULL"
    INVOICE ||--o{ PAYMENT : "invoiceId CASCADE"
    CUSTOMER_PROFILE |o--o{ QUOTATION : "customerId SET NULL"
    CUSTOMER_PROFILE ||--o{ CONTRACT : "customerId CASCADE"
    CUSTOMER_PROFILE |o--o{ APPOINTMENT : "customerId SET NULL"
    USER |o--o{ APPOINTMENT : "assigneeId SET NULL"
    USER |o--o{ EXPENSE : "recordedById SET NULL"

    %% ============ Organization, assets, CMDB and ITSM relations ============
    ORGANIZATION ||--o{ ORGANIZATION_MEMBERSHIP : "organizationId CASCADE"
    USER ||--o{ ORGANIZATION_MEMBERSHIP : "userId CASCADE"
    ORGANIZATION ||--o{ LOCATION : "organizationId CASCADE"
    ORGANIZATION ||--o{ DEPARTMENT : "organizationId CASCADE"
    USER |o--o{ ASSET : "assignedUserId SET NULL"
    CUSTOMER_PROFILE |o--o{ ASSET : "customerId SET NULL"
    ASSET ||--o{ ASSET_HISTORY : "assetId CASCADE"
    USER |o--o{ CONFIGURATION_ITEM : "ownerId SET NULL"
    CONFIGURATION_ITEM ||--o{ CI_RELATION : "fromId CASCADE"
    CONFIGURATION_ITEM ||--o{ CI_RELATION : "toId CASCADE"
    USER |o--o{ PROBLEM : "createdById SET NULL"
    USER |o--o{ CHANGE_REQUEST : "createdById SET NULL"

    %% ============ CRM, projects, knowledge, chat, assessment and content relations ============
    USER |o--o{ LEAD : "ownerId SET NULL"
    USER |o--o{ OPPORTUNITY : "ownerId SET NULL"
    CUSTOMER_PROFILE |o--o{ OPPORTUNITY : "customerId SET NULL"
    USER |o--o{ PROJECT : "ownerId SET NULL"
    PROJECT |o--o{ TASK : "projectId SET NULL"
    USER |o--o{ TASK : "assigneeId SET NULL"
    USER |o--o{ KNOWLEDGE_ARTICLE : "authorId SET NULL"
    CUSTOMER_PROFILE |o--o{ CHAT_SESSION : "customerId SET NULL"
    USER |o--o{ CHAT_SESSION : "agentId SET NULL"
    CHAT_SESSION ||--o{ CHAT_MESSAGE : "sessionId CASCADE"
    USER |o--o{ CHAT_MESSAGE : "senderId SET NULL"
    CUSTOMER_PROFILE |o--o{ IT_ASSESSMENT : "customerId SET NULL"
    IT_ASSESSMENT ||--o{ IT_ASSESSMENT_ANSWER : "assessmentId CASCADE"
    USER |o--o{ BLOG_POST : "authorId SET NULL"
    PRODUCT_CATEGORY |o--o{ PRODUCT : "categoryId SET NULL"
    AI_CONVERSATION ||--o{ AI_MESSAGE : "conversationId CASCADE"
```

---

## 3. Textual relationship summary

The 58 FK-bearing relations in the active schema are listed below. `1 : 0..N` means the child has exactly one parent and a parent may have zero or many children; `0..1 : 0..N` means the child's parent link is optional.

### 3.1 Identity and customer

| Parent | Child | FK on child | Cardinality | On delete |
|---|---|---|---|---|
| `User` | `AccountRequest` (applicant) | `userId` (unique) | `0..1 : 1` | Cascade |
| `User` | `AccountRequest` (reviewer) | `reviewedById` | `0..1 : 0..N` | SetNull |
| `User` | `Account` | `userId` | `1 : 0..N` | Cascade |
| `User` | `Session` | `userId` | `1 : 0..N` | Cascade |
| `User` | `TwoFactor` | `userId` | `1 : 0..N` | Cascade |
| `User` | `CustomerProfile` | `userId` (unique) | `0..1 : 1` | Cascade |
| `User` | `EmployeeProfile` | `userId` (unique) | `0..1 : 1` | Cascade |
| `User` | `Notification` | `userId` | `1 : 0..N` | Cascade |
| `User` | `AIConversation` | `userId` | `0..1 : 0..N` | SetNull |
| `User` | `AuditLog` (actor) | `actorId` | `0..1 : 0..N` | SetNull |

`Verification`, `AICachedAnswer`, and `AIRateLimit` are standalone tables with no relations.

### 3.2 Services and support

| Parent | Child | FK on child | Cardinality | On delete |
|---|---|---|---|---|
| `ServiceCategory` | `Service` | `categoryId` | `0..1 : 0..N` | SetNull |
| `CustomerProfile` | `ServiceRequest` | `customerId` | `1 : 0..N` | Cascade |
| `Service` | `ServiceRequest` | `serviceId` | `1 : 0..N` | Cascade |
| `CustomerProfile` | `SupportTicket` | `customerId` | `1 : 0..N` | Cascade |
| `User` | `SupportTicket` (assignee) | `assignedToId` | `0..1 : 0..N` | SetNull |
| `Service` | `SupportTicket` | `serviceId` | `0..1 : 0..N` | SetNull |
| `SupportTicket` | `TicketMessage` | `ticketId` | `1 : 0..N` | Cascade |
| `User` | `TicketMessage` (author) | `authorId` | `1 : 0..N` | Cascade |
| `SupportTicket` | `TicketAttachment` | `ticketId` | `1 : 0..N` | Cascade |
| `SupportTicket` | `TicketActivityLog` | `ticketId` | `1 : 0..N` | Cascade |

`TicketAttachment.uploadedBy` and `TicketActivityLog.actorId` are plain scalars with **no FK** and are therefore not drawn as relations.

### 3.3 Billing and commercial operations

| Parent | Child | FK on child | Cardinality | On delete |
|---|---|---|---|---|
| `CustomerProfile` | `Subscription` | `customerId` | `1 : 0..N` | Cascade |
| `SubscriptionPlan` | `Subscription` | `planId` | `1 : 0..N` | **Restrict** |
| `CustomerProfile` | `Invoice` | `customerId` | `1 : 0..N` | Cascade |
| `Subscription` | `Invoice` | `subscriptionId` | `0..1 : 0..N` | SetNull |
| `Invoice` | `Payment` | `invoiceId` | `1 : 0..N` | Cascade |
| `CustomerProfile` | `Quotation` | `customerId` | `0..1 : 0..N` | SetNull |
| `CustomerProfile` | `Contract` | `customerId` | `1 : 0..N` | Cascade |
| `CustomerProfile` | `Appointment` | `customerId` | `0..1 : 0..N` | SetNull |
| `User` | `Appointment` (assignee) | `assigneeId` | `0..1 : 0..N` | SetNull |
| `User` | `Expense` (recorder) | `recordedById` | `0..1 : 0..N` | SetNull |

### 3.4 Organization foundation, assets, CMDB, ITSM

| Parent | Child | FK on child | Cardinality | On delete |
|---|---|---|---|---|
| `Organization` | `OrganizationMembership` | `organizationId` | `1 : 0..N` | Cascade |
| `User` | `OrganizationMembership` | `userId` | `1 : 0..N` | Cascade |
| `Organization` | `Location` | `organizationId` | `1 : 0..N` | Cascade |
| `Organization` | `Department` | `organizationId` | `1 : 0..N` | Cascade |
| `User` | `Asset` (assignee) | `assignedUserId` | `0..1 : 0..N` | SetNull |
| `CustomerProfile` | `Asset` | `customerId` | `0..1 : 0..N` | SetNull |
| `Asset` | `AssetHistory` | `assetId` | `1 : 0..N` | Cascade |
| `User` | `ConfigurationItem` (owner) | `ownerId` | `0..1 : 0..N` | SetNull |
| `ConfigurationItem` | `CIRelation` (`FromCI`) | `fromId` | `1 : 0..N` | Cascade |
| `ConfigurationItem` | `CIRelation` (`ToCI`) | `toId` | `1 : 0..N` | Cascade |
| `User` | `Problem` (creator) | `createdById` | `0..1 : 0..N` | SetNull |
| `User` | `ChangeRequest` (creator) | `createdById` | `0..1 : 0..N` | SetNull |

`Release`, `SLAPolicy`, and `Workflow` have no relations. `AssetHistory.actorId` is a plain scalar with **no FK**. `EmployeeProfile.department` is a **string**, not a relation to `Department`.

### 3.5 CRM, projects, knowledge, chat, assessment and content

| Parent | Child | FK on child | Cardinality | On delete |
|---|---|---|---|---|
| `User` | `Lead` (owner) | `ownerId` | `0..1 : 0..N` | SetNull |
| `User` | `Opportunity` (owner) | `ownerId` | `0..1 : 0..N` | SetNull |
| `CustomerProfile` | `Opportunity` | `customerId` | `0..1 : 0..N` | SetNull |
| `User` | `Project` (owner) | `ownerId` | `0..1 : 0..N` | SetNull |
| `Project` | `Task` | `projectId` | `0..1 : 0..N` | SetNull |
| `User` | `Task` (assignee) | `assigneeId` | `0..1 : 0..N` | SetNull |
| `User` | `KnowledgeArticle` (author) | `authorId` | `0..1 : 0..N` | SetNull |
| `CustomerProfile` | `ChatSession` | `customerId` | `0..1 : 0..N` | SetNull |
| `User` | `ChatSession` (agent) | `agentId` | `0..1 : 0..N` | SetNull |
| `ChatSession` | `ChatMessage` | `sessionId` | `1 : 0..N` | Cascade |
| `User` | `ChatMessage` (sender) | `senderId` | `0..1 : 0..N` | SetNull |
| `CustomerProfile` | `ITAssessment` | `customerId` | `0..1 : 0..N` | SetNull |
| `ITAssessment` | `ITAssessmentAnswer` | `assessmentId` | `1 : 0..N` | Cascade |
| `User` | `BlogPost` (author) | `authorId` | `0..1 : 0..N` | SetNull |
| `ProductCategory` | `Product` | `categoryId` | `0..1 : 0..N` | SetNull |
| `AIConversation` | `AIMessage` | `conversationId` | `1 : 0..N` | Cascade |

Standalone content tables with no relations: `FAQ`, `Testimonial`, `ContactMessage`, `Announcement`, `SystemSetting`, `Solution`, `Industry`, `Partner`, `Client`.

---

## 4. Interpretation notes

- **Deletion distribution in this diagram:** 28 `CASCADE`, 29 `SET NULL`, 1 `RESTRICT` (58 FK relations total). The single `RESTRICT` protects `SubscriptionPlan` from deletion while subscriptions reference it.
- **Business-key uniqueness is global:** `SupportTicket.ticketNumber`, `Invoice.number`, `Quotation.number`, `Contract.number`, and `Asset.assetTag` are globally unique, not scoped by any organization/tenant key.
- **Tenancy is not represented between business entities:** `Organization` connects only to `OrganizationMembership`, `Location`, and `Department`. No ticket, invoice, subscription, asset, or chat entity has a tenant/organization FK in this diagram. Proposed tenant keys are intentionally absent; see the clearly separated proposals in `03_DATABASE_DESIGN.md` §9.
- **Ownership boundary:** customer-scoped reads/writes are enforced in application code by `apps/platform/lib/tenant-access.ts` using `CustomerProfile` identifiers and staff-role exceptions, not by database row-level security.
- **Completeness:** the diagram covers all 63 active models and all 58 FK relations. It omits non-key attributes, the 22 field-level uniques (where not needed to explain cardinality), and the 53 `@@index` declarations; those are catalogued in the companion design document.
