# ShadTech — Cloud Computing Lab Project: Compliance Checklist

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Assignment source:** `Cloud Computing - Lab Project.pdf` (one-page course brief)  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Source of truth:** current working tree, primarily `apps/platform`  
**Status date:** 2026-11-30  
**Production gate:** **NO-GO** — no cloud deployment, no public URL, no production migration

This document maps every statement in the course brief to evidence in the repository. It is a submission aid: it states what is implemented, what is partial, and what was deliberately not performed. It does not convert optional cloud work into a completed claim.

---

## 1. Status vocabulary

| Label | Meaning |
|---|---|
| `Implemented` | Source-traceable capability in the current working tree, usable in the local build. |
| `Partial` | Code or data model exists, but a workflow, guard, view, or integration is limited. |
| `Missing` | No implementation evidence found. |
| `Unverified` | Artifacts exist but production/provider/runtime behaviour was not checked. |
| `Proposed` | Academic design only. No resource, manifest, domain, or URL exists. |
| `Not performed (optional)` | The brief marks the item optional, and project constraints forbid the action. |

---

## 2. Project objective

> Design, develop, and deploy a SaaS application that solves a real-world problem using cloud computing technologies.

| Part | Status | Evidence / qualification |
|---|---|---|
| Design and develop a SaaS application | `Implemented` locally | `apps/platform` — Next.js 16 App Router, PostgreSQL/Prisma, Better Auth, four role portals. See `01_PROJECT_PROPOSAL.md`. |
| Solve a real-world problem | `Implemented` locally | Fragmented IT service/support operations for SMEs; problem statement in `01_PROJECT_PROPOSAL.md` §2. |
| Use cloud computing technologies | `Partial` / `Proposed` | Local embedded PostgreSQL and local filesystem storage are **not** cloud services. SaaS-shaped features exist; PaaS/IaaS patterns are analysed in `05_CLOUD_COMPUTING_CONCEPTS.md` but not provisioned. |
| Deploy | `Not performed (optional)` | The brief marks deployment optional. No cloud account, resource, DNS change, or public publish is permitted under the project constraints. Current URL is local only: `http://localhost:3000`. |

---

## 3. Student requirements (numbered exactly as in the brief)

| # | Brief requirement | Status | Evidence / qualification |
|---|---|---|---|
| 1 | Choose a real-world problem and propose a SaaS solution (or clone an existing one) | `Implemented` | `01_PROJECT_PROPOSAL.md` §§2–3: problem statement, solution concept, objectives, stakeholders, scope. |
| 2 | Design and implement a web-based application | `Implemented` | `apps/platform/app/` (App Router pages), `apps/platform/components/`, Tailwind CSS 4. Local run: `npm run dev:platform`. |
| 3 | Implement user registration, login, and authentication | `Implemented` | `apps/platform/lib/auth.ts` (Better Auth, Prisma adapter, password policy, 2FA, reset), `apps/platform/app/api/auth/[...all]/route.ts`, `apps/platform/actions/auth.ts`, login pages under `apps/platform/app/auth/`. |
| 4 | Support multiple users with different roles and permissions | `Implemented` (model) / `Partial` (one gap) | Five roles and fourteen permissions in `apps/platform/lib/permissions.ts`; per-request re-read in `lib/session.ts`; four portals. Known gap: `CONTENT_MANAGER` has no permitted login portal. See `06_ROLES_AND_FUNCTIONAL_DOCUMENTATION.md` §2. |
| 5 | Connect the application to a cloud-hosted database (**Optional**) | `Not performed (optional)` | Local embedded PostgreSQL via `apps/platform/scripts/dev-db.ts` on `127.0.0.1:5433/shadtech_platform`. A managed PostgreSQL pattern is documented as `Proposed` in `05_CLOUD_COMPUTING_CONCEPTS.md` §3 and `03_DATABASE_DESIGN.md`. |
| 6 | Implement CRUD operations | `Implemented` / `Partial` by module | Server actions under `apps/platform/actions/`: tickets, services, content/catalogue, users, assets, ITSM, CRM, plans. Full CRUD matrix and read-only/placeholder register in `01_PROJECT_PROPOSAL.md` §8 and `docs/execution/PHASE_0_BASELINE.md` §6. Real payment mutation and PDF export remain `Missing`. |
| 7 | Provide a dashboard for users | `Implemented` | Four portals: `/dashboard` (customer), `/support` (staff), `/admin`, `/super-admin`. Route guards in the respective `layout.tsx` files and `lib/session.ts`. |
| 8 | Ensure users can only access their authorized data | `Partial` | Enforced boundary is the **customer account**: `apps/platform/lib/tenant-access.ts` uses `{ id, customerId }` ownership predicates; ticket staff predicates and role layouts add guards. Organization-level tenancy is `Missing` (no `tenantId` on business records). Client-side recent searches/drafts are isolated per user in `apps/platform/lib/client-user-store.ts`. Multi-user isolation guards: `apps/platform/tests/unit/client-user-store.test.ts`, `apps/platform/scripts/security/multi-user-isolation.test.ts`. |
| 9 | Deploy the application to a cloud platform (**Optional**) | `Not performed (optional)` | No provider manifest, Dockerfile for the platform, DNS record, or cloud resource. Local runtime only. Rationale in §8 of this document. |
| 10 | Demonstrate the application using an online URL (**Optional**) | `Not performed (optional)` | Local demonstration at `http://localhost:3000`. Slide-by-slide local demo script in `11_PRESENTATION_OUTLINE.md`. |

**Requirement outcome:** all eight mandatory requirements have implementation evidence; the only fully unmet mandatory-adjacent item is full organization-level tenancy under requirement 8, which is recorded as `Partial`/`Missing` rather than claimed. Both cloud items that the brief labels optional were not performed.

---

## 4. Cloud computing concepts the brief asks students to explain

| # | Required explanation | Where answered in the pack | Short answer |
|---|---|---|---|
| C1 | Which SaaS features the application provides | `05_CLOUD_COMPUTING_CONCEPTS.md` §2; `01_PROJECT_PROPOSAL.md` §3 | Browser-based bilingual portals for customers, support agents, administrators and super administrators; central PostgreSQL data model; ticket/service workflows; role dashboards; notifications; AI assistant; per-user access boundaries. SaaS-shaped **locally**; subscription billing and public multi-tenancy are not delivered. |
| C2 | Which PaaS services were used during development and deployment | `05_CLOUD_COMPUTING_CONCEPTS.md` §3 | **Honest answer: none were provisioned.** Development used a local Node.js runtime and an embedded PostgreSQL cluster started by `scripts/dev-db.ts`. The pack describes the PaaS pattern that *could* be used (Next.js-capable host, managed PostgreSQL, environment-injected secrets, platform TLS) and labels it `Proposed`. The `build`/`start` scripts exist, but no provider is configured. |
| C3 | How IaaS could be used to host the application | `05_CLOUD_COMPUTING_CONCEPTS.md` §4 | `Proposed`: VM(s) running the Next.js process behind a reverse proxy, a separate PostgreSQL instance on a private network, firewall rules, a load balancer, object storage for avatars, and central logging. No VM, image, or infrastructure manifest exists. |
| C4 | The cloud architecture of the solution | `02_SYSTEM_ARCHITECTURE.md`; `04_ER_DIAGRAM.md`; Mermaid diagrams in `05_CLOUD_COMPUTING_CONCEPTS.md` | Current logical tiers: browser → Next.js App Router + proxy → Server Actions/API handlers → shared libs → Prisma → PostgreSQL, with external OpenRouter/UploadThing calls. Current topology is local; the cloud topology (managed DB, object storage, shared rate-limit store, external observability, HTTPS) is a proposed target, not an existing deployment. |
| C5 | Benefits of cloud services instead of local hosting | `05_CLOUD_COMPUTING_CONCEPTS.md` §§6–9 | Elastic capacity, provider-managed runtime/patching, managed backups and failover, shared state for horizontal scaling, central observability, and reduced local-operations burden — traded against provider dependency, configuration responsibility, and cost. The report must not claim these benefits are currently realised. |

---

## 5. Deliverables from the brief

| # | Brief deliverable | Status | Document / location |
|---|---|---|---|
| D1 | Project proposal and problem description | Complete | `01_PROJECT_PROPOSAL.md` |
| D2 | System architecture diagram | Complete | `02_SYSTEM_ARCHITECTURE.md`; Mermaid diagrams in `05_CLOUD_COMPUTING_CONCEPTS.md`; ER diagram in `04_ER_DIAGRAM.md` |
| D3 | Working SaaS application | Complete locally | `apps/platform` — running at `http://localhost:3000` (see §6) |
| D4 | Online deployment link | **Not produced (optional)** | No public URL exists. Do not substitute `localhost` for an online deployment link. |
| D5 | Database design | Complete | `03_DATABASE_DESIGN.md`; `04_ER_DIAGRAM.md`; schema at `apps/platform/prisma/schema.prisma` |
| D6 | Final project report | Complete | `12_FINAL_REPORT.md` (this pack) |
| D7 | Live demonstration and presentation | Ready for local demo | `11_PRESENTATION_OUTLINE.md`; local run steps in §6 |
| — | This requirement-to-evidence checklist | Complete | `13_ASSIGNMENT_COMPLIANCE_CHECKLIST.md` (this file) |

---

## 6. Local run and demonstration record

Commands below were executed on 2026-11-30 and the endpoints returned HTTP 200 with no server-side errors in the dev-server log. This is **local runtime verification**, not cloud deployment or production verification.

```bash
# Terminal 1 — platform database (127.0.0.1:5433)
npm run dev:db -w platform

# Terminal 2 — regenerate the platform Prisma client, then start the app
npm run db:platform:generate
npm run dev:platform
```

Verified endpoints:

| URL | Result |
|---|---|
| `http://localhost:3000/` | 200, page renders without error digest |
| `http://localhost:3000/auth/admin/login` | 200 |
| `http://localhost:3000/auth/staff/login` | 200 |
| `http://localhost:3000/auth/customer/login` | 200 |
| `http://localhost:3000/api/readyz` | 200 |
| `http://localhost:3000/api/livez` | 200 |

Notes for the demonstrator:

1. The `/auth/*` login pages are the supported entry points. Demo accounts exist only because the local seed was executed; do not present them as production credentials.
2. Use two separate browser profiles or an Incognito window to sign in as two different users at once. Two tabs in the same profile share one session cookie, so they cannot represent two accounts simultaneously.
3. `backend` and `apps/web` are legacy/parallel stacks and are not part of the active platform demonstration. They also share the generated Prisma client with the platform, so running them together is not supported.
4. Do not demonstrate unavailable placeholder pages, real payments, PDF export, an online URL, or organization-level tenancy; those items are explicitly `Missing`, `Partial`, or `Not performed`.

---

## 7. Why deployment and an online URL were not produced

The brief marks both items optional. Project constraints for this working tree forbid cloud resource creation, DNS changes, real credentials, public publishing, production database migration, and deployment. Producing an online link would require actions outside those constraints and would also contradict the current **NO-GO** production gate recorded in `docs/execution/EXECUTION_STATUS.md` and the Phase 6 reports.

The academically correct treatment is therefore to (a) explain the PaaS and IaaS deployment designs, (b) show a working local application, and (c) state plainly that no cloud deployment or public URL exists. This checklist and `12_FINAL_REPORT.md` follow that treatment.

---

## 8. Submission index

| Order | File | Purpose |
|---|---|---|
| 1 | `00_COVER_AND_METADATA.md` | Cover metadata |
| 2 | `01_PROJECT_PROPOSAL.md` | Deliverable D1 |
| 3 | `02_SYSTEM_ARCHITECTURE.md` | Deliverable D2 (architecture) |
| 4 | `03_DATABASE_DESIGN.md` | Deliverable D5 (database) |
| 5 | `04_ER_DIAGRAM.md` | Deliverable D2/D5 (diagram) |
| 6 | `05_CLOUD_COMPUTING_CONCEPTS.md` | Cloud explanations C1–C5 |
| 7 | `06_ROLES_AND_FUNCTIONAL_DOCUMENTATION.md` | Roles and workflows |
| 8 | `07_FUNCTIONAL_AND_NON_FUNCTIONAL_REQUIREMENTS.md` | FR/NFR register |
| 9 | `08_USER_MANUAL.md` | Role-oriented procedures |
| 10 | `09_INSTALLATION_AND_SETUP_GUIDE.md` | Local setup |
| 11 | `10_FINAL_REPORT_STRUCTURE.md` | Report outline and evidence convention |
| 12 | `11_PRESENTATION_OUTLINE.md` | Deliverable D7 (presentation) |
| 13 | `12_FINAL_REPORT.md` | Deliverable D6 (final report) |
| 14 | `13_ASSIGNMENT_COMPLIANCE_CHECKLIST.md` | This map from the course brief to evidence |
| 15 | `screenshots/` | Local-build screenshots embedded in `12_FINAL_REPORT.md` Appendix E |
