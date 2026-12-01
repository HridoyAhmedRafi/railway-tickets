# RTBS Project Roadmap

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Plan status:** Proposed; awaiting project-owner approval
> **Execution status:** Not started; no application code is authorized by this plan
> **Source of truth:** Locked requirements remain in `docs/00-governance/PRD.md` and `BUSINESS-RULES.md`. This roadmap organizes, but does not amend, those decisions.

## 1. Purpose and governance

This roadmap is the navigation and sequencing layer for the execution system. The [Master Task Board](MASTER-TASK-BOARD.md) is the task-level source of truth; [Execution Tracker](EXECUTION-TRACKER.md) is the source of actual progress. The existing detailed requirements, stories, and test expectations remain in the documents listed in the [Project Reference](../00-governance/PROJECT_REFERENCE.md).

**Approval gate:** No implementation begins until the owner approves the scope and execution structure, the architecture conflicts and other pre-start decisions are resolved, and the dependencies in the Project Reference approval checklist are accepted. Approval of this planning package does not approve any unlisted scope or change a locked requirement.

### Planning conventions

- IDs are stable and globally unique within this plan: project `RTBS-PRJ`; phases `PH-0`–`PH-6`; milestones `M0`–`M7`; epics `E1`–`E8`; stories `US-001`–`US-039`; tasks `T-###`; subtasks `ST-###`.
- Each item has one parent at the next level. Dependency relationships are separate from hierarchy.
- Sprint names indicate sequence only. Sprint length, start/end dates, and team capacity are **TBD**; no calendar commitment is implied.
- Task effort is **TBD** until the team estimates it. The prior Roadmap's duration assumptions are not commitments.
- Priority values in the task board use Critical, High, Medium, and Low. Statuses use only Backlog, Ready, In Progress, Blocked, In Review, and Done.
- Scope is the approved Bangladesh single-operator MVP. Refunds, tax/VAT, service fees, fare classes, waitlists/quotas, multi-leg trips, additional payment providers, SMS/WhatsApp, PDF/QR, and other deferred items remain excluded.

## 2. Project hierarchy

```text
RTBS-PRJ Railway Ticket Booking System — Bangladesh MVP
├─ PH-0 Foundation and delivery platform → M0 → E1
├─ PH-1 Identity and access → M1 → E2
├─ PH-2 Catalog, routes, schedules, and inventory → M2 → E3
├─ PH-3 Search and seat availability → M3 → E4
├─ PH-4 Booking holds and PNR → M4 → E5
├─ PH-5 Payment and reconciliation → M5 → E6
└─ PH-6 Operations, hardening, and launch → M6/E7; M7/E8
```

The explicit story and task parent links are in the [Master Task Board](MASTER-TASK-BOARD.md). E7 and E8 are both children of PH-6, but have separate milestone gates. Some E3 schedule-cancellation work depends on booking infrastructure and is therefore sequenced in Sprint 6; milestone completion follows verified exit evidence, not the phase label or calendar order.

## 3. Phase and milestone roadmap

| Phase | Outcome | Milestone(s) | Epic(s) | Exit evidence |
|---|---|---|---|---|
| PH-0 Foundation and delivery platform | Reproducible, observable, testable delivery foundation | M0 | E1 | CI and preview health; replica-set transaction commit/abort proof; redacted request telemetry |
| PH-1 Identity and access | Verified passenger/staff accounts and access controls | M1 | E2 | Registration/verification, login, reset, session controls, RBAC and lockout acceptance evidence |
| PH-2 Catalog, routes, schedules, and inventory | Valid catalog and immutable schedule snapshots with generated inventory | M2 | E3 | Catalog ownership/uniqueness, route publication, schedule snapshots, exact seat generation, and schedule-cancellation behavior verified |
| PH-3 Search and seat availability | Server-authoritative segment search, trip detail, accessible seat map | M3 | E4 | Search/seat-map correctness, no-PII response, and performance acceptance evidence |
| PH-4 Booking holds and PNR | Atomic, all-or-nothing, idempotent holds and booking access | M4 | E5 | Concurrency, segment overlap, PNR, active-hold, expiry, and authorization evidence |
| PH-5 Payment and reconciliation | Hosted checkout with validated confirmation and safe anomaly handling | M5 | E6 | Sandbox evidence for valid, failed, duplicate, late, mismatched and reconciled payments |
| PH-6 Operations, hardening, and launch | Cancellation, notifications, reporting, compliance, UAT, release controls | M6, M7 | E7, E8 | Operational workflows, audit/privacy, quality gates, legal approval, backup/rollback, UAT, and launch approval |

M0–M6 are product/operational readiness gates; M7 is a production-release gate. M7 cannot be marked Done until the product owner explicitly approves release.

## 4. Dependency-driven delivery sequence

1. Close the approval gate and architecture/setup decisions.
2. Establish the foundation and transaction-capable development/test environments.
3. Implement identity and staff access controls.
4. Build catalog, routes, schedules, and generated seats.
5. Add segment-aware discovery and seat selection.
6. Implement booking/hold atomicity, idempotency, and expiry.
7. Integrate hosted payment and authoritative payment confirmation.
8. Complete cancellation, schedule fan-out, notifications, staff tools, and reconciliation.
9. Complete reports, audit/privacy, release quality, UAT, and compliance checks.

This is a dependency map, not authority to begin the next task. The [Sprint Plan](SPRINT-PLAN.md) assigns the existing backlog without durations. A task may start only when its explicit dependencies are Done and its start conditions are satisfied.

## 5. Open pre-start decisions and external dependencies

These are preserved from the source documents and are not resolved by this plan:

| Item | Why it matters | Gate / owner to confirm |
|---|---|---|
| Backend language: JavaScript or TypeScript | `DATABASE.md` and `TECH-STACK.md` favor TypeScript; `SYSTEM-ARCHITECTURE.md` and Roadmap specify JavaScript; `API.md` leaves the choice open | Product/engineering owner must approve one consistent decision and align documents before T-001 |
| Architecture Review and remaining technical decisions | Architecture documents require explicit review/approval before implementation | Product/engineering/security owners; close the Architecture Review approval checklist |
| Better Auth version and MongoDB/session behavior | Identity schema, refresh/session controls, and staff session lifetime depend on the pinned version | Engineering owner before identity work |
| Payment-session reuse and SSLCOMMERZ callback/validation details | Provider adapter and idempotent payment attempts depend on actual provider behavior | Engineering/operations; sandbox access and validated contract before payment integration |
| Email provider/domain | Verification, reset, booking, and cancellation emails need a provider and verified sender domain | Product/operations; retain provider-neutral adapter |
| Atlas replica-set, Vercel projects, domains, secrets, and CI access | Required to execute and verify transactional work and deployments | Engineering/operations before affected tasks |
| Legal review of no-refund policy and one-year retention (D-30) | Required before production launch; schedule cancellation without refunds is a documented customer-protection risk | Product/legal before M7 |
| Operational procedures for flagged payments, cron frequencies/batches, and report conventions | Needed for support, reconciliation, and runtime operations | Product/operations/engineering before the relevant work is Ready |
| Formal OpenAPI validator and runtime contract approach | Required to prove API/OpenAPI consistency | Engineering before T-130 |

## 6. Change control

Any change to locked requirements D-01–D-18 requires a written impact proposal and approval before implementation, followed by updates to affected requirements, business rules, API/database contracts, edge cases, tests, and this planning system. Deferred decisions D-19–D-30 are not included unless separately approved. The delivery team must stop and request a decision if a requirement is ambiguous or an architectural change is needed.
