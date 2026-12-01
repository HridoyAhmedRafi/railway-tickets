# RTBS Task Breakdown

Every task links to a parent story and has a verifiable deliverable. Estimates: TBD. Dependencies must be satisfied before a task starts.

## E1 - Foundation

| Task | Parent | Frontend / backend / database / testing work | Deliverable | Dependencies |
|---|---|---|---|---|
| T-001 | US-001 | Engineering: create approved monorepo layout, package scripts, lint/typecheck, test runners, shared Zod/error packages. | Green local CI commands and shared package skeleton | Approved backend language |
| T-002 | US-001 | Database/testing: create Atlas and Docker replica-set configuration; prove one transaction commit/abort. | Reproducible replica-set environment | T-001 |
| T-003 | US-002 | Backend/frontend/DevOps: deploy Express and Next.js separately to preview; add health and DB ping. | Separate preview deployments and `/health` evidence | T-001, T-002 |
| T-004 | US-002 | Testing/DevOps: configure CI, secret scanning, migration/schema validation, preview smoke checks. | Branch protection and automated preview pipeline | T-003 |
| T-005 | US-003 | Backend/observability: implement request IDs, structured logs, redaction middleware, Sentry integration. | Correlatable, redacted production telemetry | T-001 |
| T-006 | US-003 | Testing: add PII/token/log redaction tests and alert/runbook stubs. | Security log test suite | T-005 |

## E2 - Identity and access

| Task | Parent | Frontend / backend / database / testing work | Deliverable | Dependencies |
|---|---|---|---|---|
| T-010 | US-004 | Backend/database: pin Better Auth; configure MongoDB adapter with client and RTBS user fields. | Verified identity adapter configuration | T-001, T-002 |
| T-011 | US-004 | Backend/frontend: implement registration and verification UX/API; queue verification email. | End-to-end registration flow | T-010 |
| T-012 | US-005 | Backend: implement single-use verification/resend behavior and 24-hour expiry. | Verification state machine | T-010 |
| T-013 | US-005 | Testing: add valid, expired, repeated, and unknown-email verification cases. | Verification integration suite | T-012 |
| T-014 | US-006 | Backend/database: configure password policy/Argon2, login lockout, suspended-state handling. | Secure login lifecycle | T-010 |
| T-015 | US-006 | Frontend: implement login, lockout, and generic error UI. | Accessible login flow | T-014 |
| T-016 | US-007 | Backend: configure short-lived credentials, secure rotating session/refresh/CSRF behavior. | Working refresh rotation | T-010 |
| T-017 | US-007 | Testing: test reuse, invalidation, expiration, and missing-CSRF cases. | Session security suite | T-016 |
| T-018 | US-008 | Backend/email/database: implement forgot/reset/change-password tokens and revoke sessions. | Password recovery lifecycle | T-010 |
| T-019 | US-008 | Frontend/testing: implement reset/change forms and single-use-token/unknown-email tests. | Recoverable password UX | T-018 |
| T-020 | US-009 | Backend/database: implement one-role policy, suspended users, profile updates, and last-admin guard. | RBAC/user state model | T-010 |
| T-021 | US-009 | Backend/frontend: implement staff promotion reset and Admin role/status endpoints/UI. | Audited user administration | T-020 |
| T-022 | US-009 | Testing: test role/status/ownership and session revocation matrix. | RBAC integration suite | T-021 |

## E3 - Catalog, routes, schedules, and inventory

| Task | Parent | Frontend / backend / database / testing work | Deliverable | Dependencies |
|---|---|---|---|---|
| T-030 | US-010 | Database: create station/train JSON schemas and unique/ownership indexes. | Catalog database constraints | T-002 |
| T-031 | US-010 | Backend/frontend: implement station/train Admin CRUD and station read flows. | Station/train management | T-020, T-030 |
| T-032 | US-010 | Testing: test duplicate codes/numbers, inactive/dependent records, and cross-owner access. | Catalog policy suite | T-031 |
| T-033 | US-011 | Backend/database: implement deterministic coach template/seat metadata validation. | Train coach model | T-030 |
| T-034 | US-011 | Frontend: implement train coach-template form and ownership-visible controls. | Coach configuration UI | T-033 |
| T-035 | US-012 | Database/backend: implement draft/publish route versions and immutable published validation. | Route version model | T-030 |
| T-036 | US-012 | Frontend/testing: implement route stop/fare editor and publish/rejection tests. | Route management workflow | T-035 |
| T-037 | US-013 | Database/backend: implement schedule snapshots, time conversion, and partial unique schedule constraint. | Schedule model | T-035 |
| T-038 | US-013 | Frontend: implement schedule create/list/cancel surfaces. | Schedule management UI | T-037 |
| T-039 | US-014 | Database/backend: implement atomic seat-document generation for coach templates. | Complete schedule seat set | T-033, T-037 |
| T-040 | US-014 | Testing: test exact count, duplicates, abort, and seat numbering. | Seat-generation suite | T-039 |
| T-041 | US-015 | Backend/database: implement schedule cancellation transaction, booking fan-out, and outbox records. | Idempotent schedule cancellation | T-037, T-039 |
| T-042 | US-015 | Frontend/testing: implement schedule-cancel confirmation and edge-case tests. | Cancellation workflow and suite | T-041 |

## E4 - Search and seat availability

| Task | Parent | Frontend / backend / database / testing work | Deliverable | Dependencies |
|---|---|---|---|---|
| T-050 | US-016 | Database/backend: implement station/route/schedule search indexes and segment filtering. | Segment-aware search query | T-037, T-039 |
| T-051 | US-016 | Frontend: implement responsive search form/results/empty/error states. | Search UX | T-050 |
| T-052 | US-016 | Testing: test stop order, past date, sold out, cutoff, and p95 target. | Search correctness/performance suite | T-050, T-051 |
| T-053 | US-017 | Backend: build server-calculated trip detail and snapshot fare/cutoff. | Trip detail contract | T-050 |
| T-054 | US-017 | Frontend/testing: implement detail review and cutoff behavior. | Trip detail UI and tests | T-053 |
| T-055 | US-018 | Backend/database: implement overlap-aware seat-map availability and TTL/lazy-expiry guards. | Seat map inventory response | T-039, T-050 |
| T-056 | US-018 | Frontend: implement accessible seat grid, keyboard selection, and conflict refresh. | Seat map UX | T-055 |
| T-057 | US-018 | Testing: test adjacent, overlapping, held, expired, and PII-free seat states. | Seat-map suite | T-055, T-056 |

## E5 - Booking holds and PNR

| Task | Parent | Frontend / backend / database / testing work | Deliverable | Dependencies |
|---|---|---|---|---|
| T-060 | US-019 | Database/backend: implement booking schema, PNR generation, hold slot, fare snapshot, and passenger schema. | Booking transaction model | T-039, T-050 |
| T-061 | US-019 | Backend: implement Zod/OpenAPI booking validation and server fare calculation. | Booking API contract | T-060 |
| T-062 | US-019 | Frontend: implement passenger form, review, no-refund warning, and hold countdown. | Booking UX | T-061 |
| T-063 | US-020 | Backend/database: implement conditional per-seat allocation and short MongoDB transaction with overlap predicate. | Atomic allocation service | T-060 |
| T-064 | US-020 | Testing: run 50-seat/adjacent/overlap/transaction-abort concurrency scenarios. | Concurrency proof suite | T-063 |
| T-065 | US-021 | Backend/database: implement active hold update, grace/departure caps, lazy expiry, and user hold slot. | Hold lifecycle | T-060 |
| T-066 | US-021 | Testing/frontend: test hold countdown and reclaim after expiry. | Hold lifecycle/UI suite | T-065 |
| T-067 | US-022 | Database/backend: implement 24-hour idempotency keys and replay/in-progress behavior. | Booking idempotency | T-060 |
| T-068 | US-022 | Testing: test parallel replay, changed body, and access-token retry. | Idempotency suite | T-067 |
| T-069 | US-023 | Backend/frontend: implement booking list/detail/ticket and owner/staff authorization. | Booking read surfaces | T-060 |
| T-070 | US-023 | Testing: test owner, staff, cross-owner, and PII audit behavior. | Booking authorization suite | T-069 |

## E6 - Payment

| Task | Parent | Frontend / backend / database / testing work | Deliverable | Dependencies |
|---|---|---|---|---|
| T-080 | US-024 | Backend/database: create payment attempt/session records and unique tranId. | Payment initiation model | T-060 |
| T-081 | US-024 | Integration: implement SSLCOMMERZ init adapter and payment-session endpoint. | Hosted checkout session | T-080 |
| T-082 | US-024 | Frontend/testing: implement pay action and retry/expired-session states. | Checkout UX | T-081 |
| T-083 | US-025 | Backend/database: implement IPN event dedupe, validation call, state/seat transaction, and outbox. | Authoritative IPN confirmation | T-080 |
| T-084 | US-025 | Testing: test valid IPN, amount/currency mismatch, provider failure, and transaction boundary. | IPN suite | T-083 |
| T-085 | US-026 | Backend/frontend: implement redirect endpoints that never mutate state and status polling. | Informational redirect flow | T-081 |
| T-086 | US-027 | Backend/database: implement second-success/late/expired/reallocated/mismatch `flagged` behavior. | Flagged-payment model | T-083 |
| T-087 | US-027 | Frontend/admin: implement flagged-payment detail/notes/resolution UI. | Offline payment review workflow | T-086 |
| T-088 | US-027 | Testing: test duplicates, late, mismatch, orphan, and cancellation/payment races. | Payment anomaly suite | T-086 |
| T-089 | US-028 | Backend/cron: implement reconciliation for pending payments and unknown/late evidence. | Reconciliation job | T-083 |
| T-090 | US-028 | Testing/operations: test missed IPN, provider outage, bounded reruns, and alerts. | Reconciliation suite/runbook | T-089 |

## E7 - Cancellation, notifications, and staff

| Task | Parent | Frontend / backend / database / testing work | Deliverable | Dependencies |
|---|---|---|---|---|
| T-100 | US-029 | Backend/database: implement passenger cancellation, seat release, and idempotent state transition. | Passenger cancellation service | T-063, T-065 |
| T-101 | US-029 | Frontend: implement no-refund warning/acknowledgement and cancellation confirmation. | Cancellation UX | T-100 |
| T-102 | US-029 | Testing: test confirmed/pending, departure cutoff, already-cancelled, and no-refund invariant. | Cancellation suite | T-100, T-101 |
| T-103 | US-030 | Backend/audit: implement staff cancellation reason, ownership, scope, and audit record. | Audited staff cancellation | T-100 |
| T-104 | US-030 | Testing: test unauthorized/after-departure/missing-reason and operator scope. | Staff cancellation suite | T-103 |
| T-105 | US-031 | Backend/cron: implement lazy expiry and bounded cron hold expiration. | Hold expiry convergence | T-065 |
| T-106 | US-031 | Testing: test cron/lazy race and old allocation not blocking. | Expiry suite | T-105 |
| T-107 | US-032 | Database/backend: implement email outbox, retry/dead status, templates, and send cron. | Durable email delivery | T-018, T-083, T-100 |
| T-108 | US-032 | Testing: test duplicate send, retries, delivery, and redaction. | Email outbox suite | T-107 |
| T-109 | US-033 | Backend/frontend: implement PNR/admin booking search with reason and ownership checks. | Staff lookup workflow | T-020, T-069 |
| T-110 | US-033 | Testing: test 404 enumeration protection and audit reason. | Staff lookup suite | T-109 |
| T-111 | US-034 | Backend/database/frontend: implement user role/status/suspension management and last-admin guard. | Admin user management | T-020, T-021 |
| T-112 | US-034 | Testing: test promotion/reset/session revocation and forbidden demotion. | User administration suite | T-111 |

## E8 - Reporting, hardening, and release

| Task | Parent | Frontend / backend / database / testing work | Deliverable | Dependencies |
|---|---|---|---|---|
| T-120 | US-035 | Database/backend: implement sales aggregation and operator scoping. | Sales report API | T-083 |
| T-121 | US-035 | Frontend/testing: implement sales filters/export deferred-as-JSON and report tests. | Sales report UI/suite | T-120 |
| T-122 | US-036 | Database/backend: implement occupancy segment formula and grouping. | Occupancy report API | T-063, T-083 |
| T-123 | US-036 | Frontend/testing: implement occupancy UI and formula tests. | Occupancy report UI/suite | T-122 |
| T-124 | US-037 | Database/backend: implement audit logs, retention/anonymisation jobs, and staff PII controls. | Audit and retention system | T-002, T-020 |
| T-125 | US-037 | Testing: test staff action coverage and retention/anonymisation. | Privacy/audit suite | T-124 |
| T-126 | US-038 | Backend/DevOps: implement rate limits, CORS/CSRF/security headers, secret controls, and monitoring alerts. | Hardened runtime | T-001, T-003 |
| T-127 | US-038 | Frontend: complete WCAG 2.2 AA passenger/staff journeys and responsive states. | Accessible UI | All feature UIs |
| T-128 | US-038 | Testing: run load/concurrency/security/accessibility/contract tests. | Release quality evidence | T-064, T-084, T-126, T-127 |
| T-129 | US-039 | Engineering/product/legal: complete runbooks, backup/PITR, rollback, legal copy, UAT, and launch checklist. | MVP release package | T-128 |
| T-130 | US-039 | Testing: perform formal OpenAPI validation and Zod/OpenAPI synchronization. | Machine-validated API contract | T-061, all endpoints |
