# RTBS Project Execution Plan

> **Project:** Railway Ticket Booking System (RTBS) - Bangladesh MVP  
> **Status:** Execution plan; implementation not started  
> **Canonical sources:** [Project Reference](../00-governance/PROJECT_REFERENCE.md), [PRD](../00-governance/PRD.md), [Business Rules](../00-governance/BUSINESS-RULES.md), [User Flows](../01-product/USER-FLOWS.md), [System Architecture](../02-architecture/SYSTEM-ARCHITECTURE.md), [Database](../03-database/DATABASE.md), [API](../04-api/API.md), [Technology Stack](../02-architecture/TECH-STACK.md), [Roadmap](ROADMAP.md)

## 1. Purpose

This document is the central execution overview for approved MVP work. It converts the locked product decisions into epics, stories, use cases, tasks, sprints, milestones, acceptance gates, and traceability. It does not authorize implementation; implementation begins only after the approval checklist in the Project Reference is complete.

## 2. Execution model

- Delivery model: modular monolith, Next.js frontend, Express API, MongoDB Atlas, SSLCOMMERZ, Better Auth, Zod.
- Delivery unit: independently reviewable vertical slice.
- Done means code, tests, docs, review, staging deployment, monitoring, and rollback evidence.
- Estimates: TBD until team capacity and velocity are confirmed. Existing ideal estimates in [Roadmap](ROADMAP.md) are non-binding planning baselines.
- Dates: configurable. Sprint start/end dates must be confirmed after story estimation.
- Scope control: D-01 through D-18 are locked. Deferred items D-19 through D-30 require separate approval and are excluded from MVP delivery.

## 3. Scope summary

### In scope

- Passenger registration, verification, login, profile, password reset, and session management.
- Admin and Train Operator catalog and schedule management.
- Segment-aware search and seat maps.
- 1-4 passenger holds for 10 minutes plus up to 2-minute grace.
- Server-calculated fares in poisha and all-or-nothing seat allocation.
- SSLCOMMERZ hosted payment, verified IPN, reconciliation, and duplicate/late/mismatched payment handling.
- Passenger/staff/schedule cancellation with no refunds.
- Email notifications through an isolated provider adapter.
- Sales and occupancy reports.
- RBAC, ownership checks, audit logs, retention, cron operations, and launch hardening.

### Explicitly excluded

Refund APIs or automatic refunds, partial cancellation, fare classes, VAT, service fees, promotions, dynamic pricing, loyalty, waitlists/RAC/quotas, multi-leg/round-trip booking, SMS/WhatsApp, PDF/QR ticketing, and multi-operator marketplace features.

## 4. Epics and priority

| Epic | Name | Priority | Stories |
|---|---|---|---|
| E1 | Foundation and delivery platform | Must | US-001-US-003 |
| E2 | Identity and access | Must | US-004-US-009 |
| E3 | Catalog, routes, schedules, and inventory | Must | US-010-US-015 |
| E4 | Search and seat availability | Must | US-016-US-018 |
| E5 | Booking holds and PNR | Must | US-019-US-023 |
| E6 | Payment and reconciliation | Must | US-024-US-028 |
| E7 | Cancellation, notifications, and staff operations | Must | US-029-US-034 |
| E8 | Reporting, hardening, compliance, and release | Must | US-035-US-039 |

Staff MFA, refunds, SMS/WhatsApp, PDF/QR, waitlist/RAC/quotas, multi-leg/round-trip, CSV exports, and Bengali localization are Won't for MVP or deferred through D-19/D-30.

## 5. User story summary

Full story detail is in [USER-STORIES.md](USER-STORIES.md). Every story has acceptance criteria in [ACCEPTANCE-CRITERIA.md](ACCEPTANCE-CRITERIA.md) and traceability in [TRACEABILITY-MATRIX.md](TRACEABILITY-MATRIX.md).

| Range | Outcome |
|---|---|
| US-001-US-003 | Reproducible environments, CI, data, observability |
| US-004-US-009 | Registration, verification, login, reset, profiles, RBAC |
| US-010-US-015 | Stations, trains, routes, schedules, coaches, seats |
| US-016-US-018 | Search, trip detail, seat map |
| US-019-US-023 | Hold, allocation, idempotency, PNR, booking views |
| US-024-US-028 | Hosted checkout, IPN, reconciliation, flagged payments |
| US-029-US-034 | Cancellation, schedule cancellation, email, staff lookup, user/admin operations |
| US-035-US-039 | Reporting, performance, security, release |

## 6. Sprint structure

The [SPRINT-PLAN.md](SPRINT-PLAN.md) defines seven dependency-ordered sprints:

1. Foundation and correctness skeleton
2. Identity and account lifecycle
3. Catalog and schedule inventory
4. Search and seat selection
5. Booking and concurrency safety
6. Payment, cancellation, and staff workflows
7. Reporting, hardening, UAT, and release

Sprint dates and capacity are TBD. A sprint may expand only after dependencies from prior sprints are complete.

## 7. Milestones

| Milestone | Required evidence |
|---|---|
| M0 Foundations ready | CI, preview deployments, replica-set transaction test, health endpoint |
| M1 Accounts ready | Verified register/login/reset/refresh flows and auth controls |
| M2 Catalog ready | Stations, trains, immutable routes, schedules, and generated seats |
| M3 Discovery ready | Search, trip detail, segment availability, and seat map |
| M4 Booking core ready | Idempotent holds, PNR, no double booking, and expiry |
| M5 Payments ready | Verified IPN, flagging, reconciliation, sandbox evidence |
| M6 Operations ready | Cancellation, notifications, staff tools, reports, audit |
| M7 MVP release-ready | UAT, load/security/accessibility gates, legal approval, rollback |

## 8. Critical path

1. Approved contracts and infrastructure.
2. MongoDB replica set and schema/index implementation.
3. Better Auth identity and RBAC.
4. Catalog, route snapshots, and schedule/seat generation.
5. Segment-aware search and availability.
6. Atomic booking/hold transaction and idempotency.
7. SSLCOMMERZ payment session and verified IPN confirmation.
8. Cancellation/expiry/reconciliation correctness.
9. Staff operations, reports, notifications, and audit.
10. Concurrency, payment, security, accessibility, load, UAT, and launch controls.

Payment and concurrency work are on the critical path and must not be left for end-of-project hardening.

## 9. Release readiness

The MVP gate requires:

- Zero confirmed overlapping allocations in concurrency tests.
- Every confirmed booking has a validated successful payment.
- Late, duplicate, mismatched, or cancelled-booking payments are flagged, never silently confirmed or refunded.
- Hold expiry is correct even when cron is unavailable.
- Server-side fare and availability are authoritative.
- Better Auth, RBAC, ownership, lockout, and PII controls pass.
- Email and no-refund copy are approved.
- Atlas backup/PITR, monitoring, alerts, runbooks, retention, and rollback are ready.
- OpenAPI and Zod contracts pass formal and contract validation.
- Backend language conflict is resolved before implementation.
- SSLCOMMERZ credentials, callback URLs, email provider/domain, and legal review are complete.

## 10. Risks and unresolved decisions

| Decision/risk | Type | Required resolution |
|---|---|---|
| JavaScript vs TypeScript backend | Architecture conflict | Approve JavaScript or TypeScript consistently across documents |
| Exact Better Auth pinned version/schema | Dependency | Pin version and verify MongoDB collection/session behavior |
| SSLCOMMERZ sandbox fields/IPN validation | Dependency | Obtain credentials and validate exact request/response behavior |
| Email provider/domain | Dependency | Select adapter provider and verify domain DNS |
| Cron frequencies and batch sizes | Operations | Confirm runtime schedule and bounded batch values |
| Revenue/occupancy report ranges and timezone | Product/technical | Confirm filter/range conventions; `Asia/Dhaka` is the default |
| Flagged-payment offline resolution workflow | Operations | Confirm manual operator steps and audit/record requirements |
| Legal no-refund and 1-year retention review | Compliance | Written approval before launch |
| Formal OpenAPI validation tooling | Engineering | Select and run validator before implementation |
| Existing Roadmap estimates | Planning | Replace with team-estimated/validated values |

## 11. Approval request

Before implementation:

1. Approve the epics, story scope, and MVP exclusions.
2. Approve the sprint dependency order and milestone gates.
3. Resolve the unresolved decisions in Section 10.
4. Confirm team capacity and convert TBD estimates/dates.
5. Approve [USE-CASES.md](USE-CASES.md), [ACCEPTANCE-CRITERIA.md](ACCEPTANCE-CRITERIA.md), [EPICS.md](EPICS.md), [USER-STORIES.md](USER-STORIES.md), [TASK-BREAKDOWN.md](TASK-BREAKDOWN.md), [SPRINT-PLAN.md](SPRINT-PLAN.md), [MILESTONES.md](MILESTONES.md), [EXECUTION-TIMELINE.md](EXECUTION-TIMELINE.md), and [TRACEABILITY-MATRIX.md](TRACEABILITY-MATRIX.md).
