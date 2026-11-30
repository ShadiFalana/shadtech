# ShadTech — Final Report Structure

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Baseline:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29)  
**Purpose:** Proposed academic chapter structure for the final Cloud Computing project report.

This document defines the structure and evidence map for the final report. It is a planning document: it does not assert that deployment, production readiness, or runtime verification has occurred. Every chapter should use the status vocabulary defined below and cite the current working-tree evidence rather than historical claims.

---

## 1. Status vocabulary for the report

| Label | Required meaning in the report |
|---|---|
| `Implemented` | Source-traceable working tree path exists. |
| `Partial` | Some functionality exists, but a material step, guard, view, or integration is limited. |
| `Missing` | No implementation evidence was found. |
| `Unverified` | Evidence exists but runtime, production, provider, or deployment behaviour was not checked. |
| `Proposed` | An academic design recommendation only; not implemented or configured. |

The report must never convert `Proposed` or `Unverified` into a completed implementation claim.

---

## 2. Evidence-reference convention

Use short citation keys in chapter text and a full evidence appendix at the end.

| Key | Full reference |
|---|---|
| `[B0]` | `docs/execution/PHASE_0_BASELINE.md` — protected baseline, current tree counts, functional/security/deployment status |
| `[AUDIT]` | `docs/audits/SHADTECH_CLOUD_ACADEMIC_AUDIT_2026-11-29.md` — full academic audit, Parts 1–12 |
| `[AC-00]` | `docs/academic/00_COVER_AND_METADATA.md` |
| `[AC-01]` | `docs/academic/01_PROJECT_PROPOSAL.md` — problem, objectives, stakeholders, scope |
| `[AC-02]` | `docs/academic/02_SYSTEM_ARCHITECTURE.md` — actual architecture |
| `[AC-03]` | `docs/academic/03_DATABASE_DESIGN.md` — schema-derived database design |
| `[AC-04]` | `docs/academic/04_ER_DIAGRAM.md` — Mermaid ER diagram |
| `[AC-05]` | `docs/academic/05_CLOUD_COMPUTING_CONCEPTS.md` — SaaS/PaaS/IaaS mapping |
| `[AC-06]` | `docs/academic/06_ROLES_AND_FUNCTIONAL_DOCUMENTATION.md` — roles, permissions, workflows |
| `[AC-07]` | `docs/academic/07_FUNCTIONAL_AND_NON_FUNCTIONAL_REQUIREMENTS.md` — FR/NFR register |
| `[AC-08]` | `docs/academic/08_USER_MANUAL.md` — role-oriented user procedures |
| `[AC-09]` | `docs/academic/09_INSTALLATION_AND_SETUP_GUIDE.md` — local setup and scripts |
| `[AC-10]` | `docs/academic/10_FINAL_REPORT_STRUCTURE.md` — this document |
| `[AC-11]` | `docs/academic/11_PRESENTATION_OUTLINE.md` — slide and demo outline |
| `[AC-12]` | `docs/academic/12_FINAL_REPORT.md` — complete final report written from the current working tree |
| `[AC-13]` | `docs/academic/13_ASSIGNMENT_COMPLIANCE_CHECKLIST.md` — course-brief requirement/deliverable map and local verification record |
| `[SRC]` | Direct source reference, e.g. `apps/platform/lib/permissions.ts:41-60` |

Where a companion academic document is still being prepared, cite the intended file path but do not describe its content as verified until it exists in the working tree.

---

## 3. Front matter

| Item | Content |
|---|---|
| Title page | Project title, course, institution, students/supervisor, semester, date |
| Abstract | 150–250 words: problem, local SaaS implementation, cloud concepts, evaluation result, current limitations |
| Declaration | Statement of individual contributions and academic integrity |
| Acknowledgements | Supervisor, institution, peers |
| Table of contents | Generated from final headings |
| List of figures | Architecture diagram, ER diagram, role matrix, workflow diagrams, screenshots |
| List of tables | Requirements, role permissions, CRUD matrix, risk register, test inventory |
| Abbreviations | SaaS, PaaS, IaaS, RBAC, RBAC override, ITSM, CMDB, CRM, ORM, CSP, HSTS, CSV, AI |

Evidence: `[AC-00]`, `[B0]` §1.

---

## 4. Chapter structure

### Chapter 1 — Introduction

**Purpose:** Establish the real-world problem, project motivation, objectives, stakeholders, and scope boundaries.

Suggested sections:

1.1 Background: IT service and support management for small and medium organisations.  
1.2 Problem statement: fragmented request, ticket, customer, and reporting workflows.  
1.3 Project objectives: browser-based multi-role platform, centralised database, role-based access, dashboards, service/ticket workflows, reporting, AI assistance.  
1.4 Stakeholders: customers, support agents, administrators, content managers, super administrators, evaluators.  
1.5 Scope: local working implementation; cloud deployment and managed infrastructure are discussed as proposals, not claimed.  
1.6 Report organisation and evidence convention.  

**Evidence:** `[AC-01]`, `[B0]` §§1, 3, 6, 11; `[AUDIT]` Part 9.

**Required honesty note:** State that `apps/platform` is the source of truth and that `backend` / `apps/web` are legacy/parallel stacks.

---

### Chapter 2 — Cloud Computing Concepts and Service Models

**Purpose:** Demonstrate understanding of the course concepts using the project as a case study.

Suggested sections:

2.1 Cloud characteristics: on-demand access, broad network access, elasticity, measured service, resource pooling.  
2.2 SaaS mapping: browser-based ShadTech portals and multi-role tenancy of application features.  
2.3 PaaS mapping: proposed Next.js-capable platform service plus managed PostgreSQL, environment-injected secrets, and platform-managed runtime.  
2.4 IaaS mapping: proposed VM-based alternative with reverse proxy, private database network, firewall, load balancer, shared object storage, and central logging.  
2.5 Deployment models: public/private/hybrid suitability; current local development is not a cloud deployment.  
2.6 Benefits and trade-offs: scalability, availability, security responsibility split, vendor dependency, cost considerations.  
2.7 Cloud concept status table: implemented locally vs proposed for cloud.  

**Evidence:** `[AC-05]`, `[B0]` §8, `[AUDIT]` Parts 8–9.

**Required honesty note:** Label PaaS/IaaS designs `Proposed`; do not imply a hosting provider, domain, TLS certificate, or public URL is configured.

---

### Chapter 3 — Requirements Analysis

**Purpose:** Present functional and non-functional requirements and map them to implementation status.

Suggested sections:

3.1 Stakeholder requirements and personas.  
3.2 Functional requirement register (FR-01…FR-n) with source evidence and status.  
3.3 Non-functional requirement register (NFR-01…NFR-n): security, usability, localisation, performance, scalability, maintainability, availability, backup.  
3.4 Academic deliverable requirements map from the audit.  
3.5 Requirement traceability matrix: requirement → page/action/model → status → evidence.  
3.6 Explicitly out-of-scope or deferred requirements.  

**Evidence:** `[AC-07]`, `[B0]` §§5–6, §11; `[AUDIT]` Parts 4, 5, 9.

**Required honesty note:** Cloud-hosted DB, cloud deployment, and live URL are unmet; invoice/payment mutations, PDF export, and several placeholder pages are incomplete.

---

### Chapter 4 — System Architecture

**Purpose:** Describe the actual local architecture before presenting cloud proposals.

Suggested sections:

4.1 Architecture overview: browser → Next.js App Router → portal layouts → server actions/API handlers → Prisma → PostgreSQL.  
4.2 Frontend: App Router pages, shared components, Tailwind CSS 4, bilingual dictionaries.  
4.3 Server-side layer: 41 server-action files, five API route files, shared libraries for session, permissions, tenant access, audit, notifications, rate limiting.  
4.4 Proxy and layout guards: cookie-presence redirect versus authoritative permission checks.  
4.5 Authentication architecture: Better Auth, DB sessions, cookies, 2FA, rate rules.  
4.6 Authorization architecture: roles, overrides, role-bound permissions, customer ownership predicates.  
4.7 Integration architecture: OpenRouter, UploadThing, webhooks, env-driven configuration.  
4.8 Architecture diagram: include a Mermaid diagram derived from `[AC-02]`.  

**Evidence:** `[AC-02]`, `[B0]` §§3, 5; `[AUDIT]` Parts 1, 3, 7.

**Required honesty note:** The proxy performs cookie-presence redirects; it is not the authoritative role validator. Runtime CSP/HSTS behaviour is `Unverified`.

---

### Chapter 5 — Database Design

**Purpose:** Present the authoritative database model and design trade-offs.

Suggested sections:

5.1 Database environment: PostgreSQL, Prisma schema, embedded development database.  
5.2 Conceptual groups: users/auth, customers, services, tickets, billing, content, notifications, AI, audit, organizations, ITSM/CRM/PM.  
5.3 Entity-relationship diagram: include the Mermaid ERD from `[AC-04]`.  
5.4 Keys, relations, and cascades: 63 models, 15 enums, 76 relation occurrences, 58 `onDelete` clauses, 53 `@@index` declarations.  
5.5 Data integrity observations: globally unique business numbers, cascade/orphan considerations, migration drift on permission arrays.  
5.6 Isolation design: customer-level predicates in `lib/tenant-access.ts`; absence of `organizationId` on business records.  
5.7 Migration strategy: `prisma generate`, `prisma migrate dev`, `prisma migrate deploy`; seed exclusion from verified databases.  

**Evidence:** `[AC-03]`, `[AC-04]`, `[B0]` §7; `[AUDIT]` Part 2.

**Required honesty note:** Organization-level multi-tenancy is `Missing` at the database level; customer-account isolation is `Partial`/implemented in application predicates.

---

### Chapter 6 — Roles, Permissions, and Security

**Purpose:** Explain identity, access control, and the security posture without overstating verification.

Suggested sections:

6.1 Role catalogue and permission catalogue from `lib/permissions.ts`.  
6.2 Role matrix and effective-permission formula.  
6.3 Role-bound permissions and last-super-admin guard.  
6.4 Login eligibility and portal routing; include the `CONTENT_MANAGER` login gap.  
6.5 Session lifecycle, revocation, and suspension.  
6.6 Customer-level ownership and ticket staff predicates.  
6.7 Static security controls: validation, safe rendering, headers, CSP design, cookies, rate rules, audit logging.  
6.8 Residual findings: override bypass paths, `/dashboard` guard, `trustedOrigins`, production header verification, shared rate store, dependency advisories, AI route caveats.  

**Evidence:** `[AC-06]`, `[B0]` §§5.2–5.3, §11; `[AUDIT]` Parts 3, 7.

**Required honesty note:** Distinguish static source review from runtime proof. Production CSP/HSTS and concurrency remain `Unverified`.

---

### Chapter 7 — Functional Implementation

**Purpose:** Walk through the implemented and partial business capabilities.

Suggested sections:

7.1 Registration and privileged access requests.  
7.2 Login, portal routing, and password reset.  
7.3 Customer management and profiles.  
7.4 Service management and service requests.  
7.5 Support tickets, replies, internal notes, assignment, and activity logs.  
7.6 Messaging, notifications, and AI assistant.  
7.7 Subscriptions, invoices, payments, quotations, and contracts.  
7.8 Dashboards by role.  
7.9 Reports, CSV export, and audit views.  
7.10 CRUD matrix and unavailable page register.  

**Evidence:** `[AC-06]`, `[AC-08]`, `[B0]` §6; `[AUDIT]` Parts 4–5.

**Required honesty note:** Include a table that marks all sixteen `UnavailablePage` routes, plus limited surfaces such as roles/permissions screens, notification settings, and billing/usage sections. State that no real payment gateway and no PDF export exist.

---

### Chapter 8 — Cloud Deployment Design and Current Status

**Purpose:** Satisfy the Cloud Computing requirement to explain deployment strategy while remaining truthful about the current state.

Suggested sections:

8.1 Current state: local Next.js development server and embedded PostgreSQL.  
8.2 PaaS proposal: Next.js host, managed PostgreSQL, environment secrets, TLS, external storage, shared rate limiting.  
8.3 IaaS proposal: VM(s), reverse proxy, private networking, firewall, load balancer, backups, central logs.  
8.4 Migration and data strategy: `db:deploy`, backup/restore drill, seed prohibition.  
8.5 Secrets and configuration: environment-variable names only; no values in the report.  
8.6 Observability proposal: health endpoints, metrics, alerting, audit retention.  
8.7 Deployment readiness gate: `PARTIAL / NO-GO`; no public URL.  
8.8 Decision record: why deployment was not performed under the baseline constraints.  

**Evidence:** `[AC-05]`, `[AC-09]`, `[B0]` §8; `[AUDIT]` Part 8.

**Required honesty note:** The report may say “the system could be deployed to PaaS/IaaS” but not “the system is deployed to PaaS/IaaS”.

---

### Chapter 9 — Testing, Verification, and Quality Assurance

**Purpose:** Describe what can be verified, what was verified statically, and what remains unexecuted.

Suggested sections:

9.1 Test inventory: unit (Vitest), E2E (Playwright), i18n checker, source-guard scripts, DB-touching security scripts.  
9.2 Test classification: source-only, server-dependent, DB-touching, state-changing.  
9.3 Static review results: route guards, ownership predicates, role-bound protections, safe rendering, validation.  
9.4 Verification commands from the setup guide.  
9.5 Items `Unverified`: production build, runtime security headers, provider health, concurrency, uncommitted migration application.  
9.6 Quality limitations: CI builds legacy stacks only; platform build/test not in CI.  

**Evidence:** `[AC-09]`, `[B0]` §§8, 10; `[AUDIT]` Parts 7, 10.

**Required honesty note:** Do not report a test as passing if it was not run. Use `Unverified` explicitly.

---

### Chapter 10 — Results and Academic Compliance

**Purpose:** Evaluate the deliverables against the course requirements.

Suggested sections:

10.1 SaaS requirement coverage table.  
10.2 Academic deliverables status table: proposal, architecture diagram, working application, URL, database design, final report, presentation.  
10.3 Evidence-backed strengths: local functional breadth, four portals, five roles, 63-model schema, reporting and audit.  
10.4 Evidence-backed gaps: deployment, live URL, tenancy, CRUD completion, documentation drift.  
10.5 Screenshots/demo evidence index from the existing screenshot packs, clearly labelled by date and build state.  

**Evidence:** `[AUDIT]` Parts 9–11, `[B0]` §11, `[AC-10]`.

**Required honesty note:** Screenshots are evidence of the local build at the time captured; they do not prove current production availability.

---

### Chapter 11 — Discussion, Limitations, and Future Work

**Purpose:** Reflect critically and propose prioritised improvements.

Suggested sections:

11.1 Architectural limitation: platform schema lacks organization-level tenancy.  
11.2 Authorization residuals: override bypass paths, dashboard/profile boundary, content-manager login.  
11.3 Functional gaps: invoice/payment mutations, attachment uploads, placeholder pages, message lifecycle.  
11.4 Operational gaps: no deployment, no backup policy, no shared rate store, local avatar storage, no job queue.  
11.5 Security and dependency posture: open advisories, production verification needs, audit writer coverage.  
11.6 Prioritised roadmap: P0 gates, P1 security/documentation, P2 functionality, P3 maintainability.  
11.7 Decision requirements: tenant model and deployment approval before major changes.  

**Evidence:** `[B0]` §11; `[AUDIT]` Parts 11–12.

---

### Chapter 12 — Conclusion

**Purpose:** Summarise achievement and final readiness without overclaiming.

Suggested content:

- ShadTech provides a substantial local SaaS implementation with multi-role portals, DB-backed workflows, and evidence-backed functionality.
- The academic cloud concepts are demonstrated by analysis and proposed architecture, not by a deployed service.
- The project is suitable for a controlled academic demonstration with explicit limitations.
- Production and online-delivery claims remain `NO-GO` until gates are satisfied and independently verified.

**Evidence:** `[B0]` §12, `[AUDIT]` Final Summary.

---

## 5. Appendices

| Appendix | Title | Contents |
|---|---|---|
| A | Installation and Setup | Condensed procedure from `[AC-09]`; environment-variable names only |
| B | User Manual | Role-oriented procedures from `[AC-08]` |
| C | Roles and Functional Documentation | Permission matrix and workflow summaries from `[AC-06]` |
| D | Requirements Traceability | FR/NFR → page/action/model → status → evidence |
| E | Database ER Diagram | Mermaid ERD from `[AC-04]` |
| F | API and Server Action Inventory | Five API route files, 41 action files, representative exports |
| G | Risk and Finding Register | Findings F-001…F-028 and AUTH-01…AUTH-05 from `[AUDIT]` |
| H | Demonstration Script | Slide-by-slide notes from `[AC-11]` |
| I | Evidence Index | Full paths, baseline date, and status of each cited artifact |
| J | Status Glossary | Implemented / Partial / Missing / Unverified / Proposed definitions |

---

## 6. Figures and tables to include

| Item | Source | Academic purpose |
|---|---|---|
| Layered architecture diagram | `[AC-02]` | Shows cloud-stack layers and request flow |
| Role/permission matrix | `[AC-06]` | Demonstrates RBAC design |
| ER diagram | `[AC-04]` | Demonstrates database design |
| Ticket/service-request state diagrams | `[AC-06]` | Shows workflow design |
| Functional status heatmap | `[B0]` §6 | Shows implemented vs partial vs unavailable modules |
| Cloud deployment proposal diagram | `[AC-05]`, `[B0]` §8 | Illustrates PaaS/IaaS options without claiming deployment |
| Requirements traceability table | `[AC-07]` | Links requirements to evidence |
| Risk register | `[AUDIT]` Part 11 | Supports critical evaluation |
| Test inventory table | `[B0]` §10 | Supports QA discussion |

---

## 7. Claims that must not appear in the final report

1. “The platform is deployed online” — no public URL or provider configuration exists.
2. “Production-ready” — baseline gate is `PARTIAL / NO-GO`.
3. “Payments are processed” — no real gateway or payment mutation actions exist.
4. “PDF reports can be exported” — CSV only; PDF is `Missing`.
5. “Full multi-tenancy is enforced” — organization-level tenancy is `Missing` at database level.
6. “Content managers can log in” — no permitted login portal exists.
7. “All role checks honour overrides” — `requireRole()` and `isTicketStaff()` do not.
8. “Placeholder pages are complete” — sixteen routes explicitly render `UnavailablePage`.
9. “Production CSP/HSTS and concurrency were verified” — both are `Unverified`.
10. “Seed data is production data” — demo markers and seed behaviour must be disclosed.

---

## 8. Recommended writing sequence

1. Freeze the evidence index and confirm that all cited academic files exist.
2. Write Chapters 1–3 (problem, cloud concepts, requirements).
3. Write Chapters 4–6 (architecture, database, roles/security) from source-derived documents.
4. Write Chapters 7–9 (functionality, cloud status, testing).
5. Write Chapters 10–12 (results, discussion, conclusion) last, after all evidence is fixed.
6. Generate figures from the academic diagram files rather than redrawing from memory.
7. Run a final terminology audit against §7 before submission.
