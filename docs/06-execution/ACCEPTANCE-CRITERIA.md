# RTBS Acceptance Criteria

Acceptance criteria use Given/When/Then where test automation or executable examples are practical. IDs AC-001 onward cover every user story and use case. They complement [EDGE-CASES.md](../01-product/EDGE-CASES.md) and [TESTING.md](../05-quality/TESTING.md).

## Foundation and delivery

| Story | Testable acceptance criteria |
|---|---|
| US-001 | **Given** a clean checkout, **when** dependencies install and CI runs, **then** lint/typecheck/tests/build complete for approved environments. **Given** a transaction test, **when** MongoDB is replica-set-backed, **then** commit and abort can be exercised. |
| US-002 | **Given** preview/staging configuration, **when** web and API deploy separately, **then** `/health` reports DB status and CI blocks failed checks. |
| US-003 | **Given** structured logs, **when** secrets/PII are logged in a test, **then** redaction prevents exposure and request IDs correlate events. |

## Identity and access

| Story | Testable acceptance criteria |
|---|---|
| US-004 | Given valid input, when registration completes, then an inactive-in-MVP/verified user is created, verification is queued, and booking remains blocked until verification. Given existing email, response must not reveal account existence. |
| US-005 | Given a valid verification token, when it is consumed, then email is verified once and expired/invalid tokens fail safely. |
| US-006 | Given a valid login, when credentials succeed, then the pinned Better Auth session is issued; 5 failures in 15 minutes lock the account for 15 minutes. |
| US-007 | Given a valid refresh session, when it rotates, then reuse detection invalidates the affected family and missing required CSRF fails. |
| US-008 | Given a reset request, when the email is unknown or known, then the response is generic and known accounts receive one 30-minute single-use token. |
| US-009 | Given role/status/profile operations, when the actor is unauthorized or changing protected fields, then they fail; Admin changes are scoped/audited and staff promotion forces reset. |

## Catalog and inventory

| Story | Testable acceptance criteria |
|---|---|
| US-010 | Given Admin/authorized staff, when station/train operations execute, then uniqueness, active/dependency rules, ownership, and audit behavior hold. |
| US-011 | Given valid coach templates, when a train is created, then seat numbering and position maps are deterministic and ownership is enforceable. |
| US-012 | Given at least two ordered stops, when a route is published, then offsets, stations, fare, and immutable version are valid. A published route cannot be edited. |
| US-013 | Given a published route and past/future date, when schedule creation occurs, then local origin date becomes UTC snapshots and duplicate active schedules are rejected. |
| US-014 | Given valid schedule data, when creation commits, then exactly the template-derived number of seat documents exists, or the transaction aborts atomically. |
| US-015 | Given `scheduled` status and authorized actor, when schedule cancellation executes, then all affected pending/confirmed bookings are cancelled, seats release, and outbox fan-out starts once. |

## Search and selection

| Story | Testable acceptance criteria |
|---|---|
| US-016 | Given valid ordered stations/date/passenger count, when search executes, then results use the server segment and exclude cancelled trips/insufficient availability. |
| US-017 | Given a valid schedule/segment, when trip detail loads, then fare is server-calculated and booking cutoff is shown accurately. |
| US-018 | Given a seat map request, when availability is calculated, then held/confirmed overlaps block, adjacent segments allow reuse, expired grace does not block, and passenger identity is absent. |

## Booking and holds

| Story | Testable acceptance criteria |
|---|---|
| US-019 | Given 1-4 valid passengers and an open schedule, when booking is created, then exact passenger count, fare snapshot, PNR, hold, and allocations commit together. |
| US-020 | Given duplicate or overlapping concurrent booking requests, when they execute, then no two blocking overlapping allocations exist and no partial allocation remains. |
| US-021 | Given one active hold, when another booking is attempted or expiry laziness applies, then active holds conflict and expired holds are reclaimable immediately. |
| US-022 | Given the same idempotency key/body, when repeated in parallel or after response, then the same booking is returned; reused key with changed body fails; in-progress replay fails safely. |
| US-023 | Given owner/staff authorization, when booking is queried, then only authorized data is returned and staff PII reads are audited. |

## Payment

| Story | Testable acceptance criteria |
|---|---|
| US-024 | Given an owned pending booking before grace, when a payment session is created, then server amount/currency is used and the provider attempt is unique/idempotent. |
| US-025 | Given valid provider success evidence, when IPN is processed, then amount/currency/tranId are validated and booking/allocations confirm atomically. |
| US-026 | Given browser redirect only, when no validated IPN arrives, then redirect never changes booking state. |
| US-027 | Given duplicate IPN, late success, duplicate success, mismatch, expired/cancelled booking, or reallocated seat, then the event is deduplicated/flagged and never silently confirmed/refunded. |
| US-028 | Given missed or pending provider payments, when reconciliation runs, then successful evidence confirms or flags and failed/cancelled evidence remains terminal/consistent. |

## Cancellation and operations

| Story | Testable acceptance criteria |
|---|---|
| US-029 | Given passenger cancellation before departure, when pending/confirmed booking is cancelled, then all allocations release and no refund record/call is created. Repeated cancellation is idempotent. |
| US-030 | Given staff cancellation before departure, when reason is supplied, then scope/audit checks pass and cancellation behavior matches passenger cancellation. |
| US-031 | Given due hold grace, when lazy expiry or cron runs, then pending booking expires and allocations/hold slot release; expired allocation no longer blocks. |
| US-032 | Given booking/verification/cancellation events, when email outbox processing runs, then emails retry safely with bounded/deduplicated delivery attempts. |
| US-033 | Given staff PNR/search request, when reason/role/ownership are valid, then permitted booking data is returned and 404 is used for hidden resources. |
| US-034 | Given role/status/user management action, when authorized, then exactly one role/status is updated and sessions/audit are handled as required. |

## Reporting and release

| Story | Testable acceptance criteria |
|---|---|
| US-035 | Given succeeded payment and date scope, when sales is generated, then totals use succeeded payments, cancellations remain revenue, and Operator scope excludes other trains. |
| US-036 | Given schedule seats/confirmed allocations, when occupancy is calculated, then formula is confirmed segment lengths divided by seats Ã— (stopCount - 1). |
| US-037 | Given staff action or money/seat change, when it occurs, then an audit record contains actor/action/time/resource; account PII is minimized. |
| US-038 | Given production-like load and adversarial requests, when tests run, then p95 targets and security/rate-limit controls meet approved thresholds. |
| US-039 | Given MVP gate checklist, when UAT/release review completes, then setup, legal, backup/PITR, monitoring, rollback, and runbook evidence is complete. |
