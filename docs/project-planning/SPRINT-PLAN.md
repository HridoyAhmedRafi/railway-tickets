# RTBS Sprint Plan

> **Status:** Proposed sequence; sprints are not authorized to start.
> **Sprint duration, dates, and capacity:** TBD. No duration or deadline is assumed.

Sprints are dependency-ordered planning containers. Scope must be re-estimated against actual team availability before each sprint is approved. A task's presence in a sprint does not make it Ready; all task dependencies and start rules still apply. The sprint task lists refer to the complete [Master Task Board](MASTER-TASK-BOARD.md).

| Sprint | Goal and deliverable | Planned tasks | Dependencies / exit evidence |
|---|---|---|---|
| S1 — Foundation | Reproducible repo, transaction-capable test environment, deployment/CI and safe telemetry | T-001–T-006 | Approval gate, language decision and access. Exit: M0 evidence |
| S2 — Identity | Verified account lifecycle, secure sessions, role/status rules and admin user controls | T-010–T-022 | S1 prerequisite work, Better Auth pin, email domain. Exit: M1 evidence |
| S3 — Catalog | Stations, trains/coaches, versioned routes, schedules and exact seat inventory | T-030–T-040 | Foundation; relevant identity/ownership dependencies. Exit: catalog/schedule/inventory evidence; cancellation T-041/T-042 remain sequenced with booking support |
| S4 — Discovery | Segment search, trip details and accessible advisory seat map | T-050–T-057 | Schedule/seat tasks Done. Exit: M3 evidence |
| S5 — Booking | Atomic booking, seat allocations, PNR, one active hold, idempotency, booking views | T-060–T-070 | Identity, schedules, discovery dependencies. Exit: M4 evidence |
| S6 — Payments and operations | Payment/reconciliation, booking and schedule cancellations, notifications, staff operations and hold cleanup | T-041, T-042, T-080–T-090, T-100–T-112 | Booking tasks; sandbox credentials; email setup. Sequence strictly by task dependencies. Exit: M5 and M6 evidence |
| S7 — Release readiness | Reports, audit/privacy, security/accessibility/load/contract tests, UAT and release package | T-120–T-130 | Prior relevant tasks and operational/legal dependencies. Exit: M7 evidence and release approval |

## Scope control and sprint operation

- Do not add a task to an active sprint unless dependencies, capacity, acceptance evidence, and owner are confirmed.
- If capacity is unknown, keep the sprint uncommitted; do not infer velocity from the old Roadmap's illustrative estimates.
- No task is started automatically because its predecessors or sprint are complete. The owner selects and approves the next task.
- If a task becomes blocked, record the reason, impact, owner, and unblock condition in the tracker; re-plan affected sprint scope rather than bypassing the dependency.
- Sprint progress uses task counts from the tracker: Done / planned task count. A blocked or in-review task is not Done.
- Sprint goals are accepted only when the linked milestone evidence is met; work not completed rolls back to Backlog or remains Blocked with a reason, not silently counted as complete.

## Dependency-aware assignment notes

- S2–S5 are sequenced around the approved product dependency chain, but start remains gated by each task's explicit dependencies.
- T-041/T-042 require the booking cancellation behavior and schedule fan-out to be implemented/verified; they are therefore assigned to S6 although their story is in E3.
- Payment provider calls remain outside database transactions. Payment confirmation must be based on validated provider evidence, not browser redirects.
- S7 includes only MVP release work. Deferred roadmap items are not sprint candidates without change approval.
