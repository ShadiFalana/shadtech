# ShadTech — Academic Documentation Pack

**Course:** Cloud Computing  
**Institution:** Al-Quds University — Faculty of Information Technology, Dual Studies  
**Project:** ShadTech — IT Services & Technical Support Management SaaS Platform  
**Baseline:** `docs/execution/PHASE_0_BASELINE.md` (2026-11-29)

This directory contains the academic deliverables required for the Cloud Computing course. All documents are written from the **current working-tree source of truth**, primarily `apps/platform`, and distinguish implemented, partial, missing, and proposed items.

## Documents

| File | Purpose |
|---|---|
| `00_COVER_AND_METADATA.md` | Official cover metadata |
| `01_PROJECT_PROPOSAL.md` | Problem, solution, objectives, stakeholders, scope, requirements, limitations |
| `02_SYSTEM_ARCHITECTURE.md` | Actual system, frontend, backend, auth, authorization, database, AI, and integration architecture |
| `03_DATABASE_DESIGN.md` | Database design from `apps/platform/prisma/schema.prisma` |
| `04_ER_DIAGRAM.md` | Mermaid ER diagram and relationship summary |
| `05_CLOUD_COMPUTING_CONCEPTS.md` | SaaS/PaaS/IaaS and cloud concepts mapped to ShadTech |
| `06_ROLES_AND_FUNCTIONAL_DOCUMENTATION.md` | Roles, permissions, and functional workflows |
| `07_FUNCTIONAL_AND_NON_FUNCTIONAL_REQUIREMENTS.md` | Numbered FR/NFR register with status and evidence |
| `08_USER_MANUAL.md` | Role-oriented user manual with honest limitations |
| `09_INSTALLATION_AND_SETUP_GUIDE.md` | Local installation and setup guide |
| `10_FINAL_REPORT_STRUCTURE.md` | Proposed structure for the final academic report |
| `11_PRESENTATION_OUTLINE.md` | Presentation/demo outline |
| `12_FINAL_REPORT.md` | Complete final project report written from the current working tree |
| `13_ASSIGNMENT_COMPLIANCE_CHECKLIST.md` | Course-brief requirement and deliverable map with local verification record |
| `screenshots/` | Local-build screenshots referenced in Appendix E of the final report |

## Evidence rules

- `apps/platform` is the active application; `backend` and `apps/web` are legacy/parallel stacks.
- No secret values are reproduced; environment-variable names only.
- Cloud deployment, managed hosting, a public URL, real payment processing, and full organization-level tenancy are **not present** in the baseline and must not be claimed as implemented.
- Where a capability is incomplete, documents must label it `Partial`, `Missing`, or `Unverified` rather than `Implemented`.
