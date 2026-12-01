# RTBS Milestones

> **Status:** Proposed; no milestone has started or passed.

Milestones are completed by evidence, not by elapsed time. Each milestone is linked to its owning epic; task-level detail and statuses are in the [Master Task Board](MASTER-TASK-BOARD.md) and [Execution Tracker](EXECUTION-TRACKER.md).

| ID | Parent phase | Name / linked epic | Entry conditions | Exit evidence | Current status |
|---|---|---|---|---|---|
| M0 | PH-0 | Foundation ready — E1 | Project approval; backend-language decision and required access approved | T-001–T-006 acceptance evidence; CI and preview health; replica-set transaction commit/abort; redacted logs | Backlog |
| M1 | PH-1 | Identity ready — E2 | M0 work dependencies Done; Better Auth version and email setup approved | T-010–T-022 evidence; verify/login/refresh/reset/logout; lockout, RBAC, ownership and session tests pass | Backlog |
| M2 | PH-2 | Catalog ready — E3 | Foundation and identity dependencies required by catalog tasks Done | T-030–T-042 evidence; ownership/uniqueness, immutable routes, schedule snapshots, exact seats, and schedule cancellation/fan-out verified | Backlog |
| M3 | PH-3 | Discovery ready — E4 | Schedule and inventory task dependencies Done | T-050–T-057 evidence; segment-aware search/detail/map, expired-hold availability, privacy and performance checks | Backlog |
| M4 | PH-4 | Booking core ready — E5 | Verified identity, schedule/inventory, and discovery dependencies Done | T-060–T-070 evidence; no overlapping/partial allocations; PNR, idempotency, one active hold, expiry and access tests | Backlog |
| M5 | PH-5 | Payments ready — E6 | Booking/hold tasks Done; SSLCOMMERZ sandbox and callback configuration available | T-080–T-090 evidence; only validated success confirms; duplicate/late/mismatch flagging and reconciliation demonstrated | Backlog |
| M6 | PH-6 | Operations ready — E7 | Booking/payment foundations available for dependent operations | T-100–T-112 evidence; cancellation/no-refund, schedule fan-out, notifications, staff lookup/admin and expiry verified | Backlog |
| M7 | PH-6 | MVP release-ready — E8 | M0–M6 evidence; legal/operational dependencies closed | T-120–T-130 evidence; reports, audit/privacy, security, accessibility, load/UAT, backups, monitoring, rollback, legal approval; explicit release-owner approval | Backlog |

## Gate rules

- A milestone is **Done** only when every required exit criterion has evidence linked from the tracker and its required child work is Done.
- A milestone cannot be marked Done by inference from a sprint ending or a percentage alone.
- Dependency order is enforced at task level. Schedule cancellation work (T-041/T-042) is scheduled after booking infrastructure because the source acceptance requires cancellation of affected bookings.
- M7 is a launch decision, not an automatic consequence of passing tests. Production release requires explicit approval.
