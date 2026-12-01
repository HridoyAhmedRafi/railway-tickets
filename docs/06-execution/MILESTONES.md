# RTBS Milestones

Calendar dates are configurable because estimates and team availability are TBD. Existing Roadmap weeks are historical planning baselines only.

| Milestone | Sprints | Exit evidence | Release gate |
|---|---|---|---|
| M0 - Foundation ready | 1 | CI green, preview health, replica-set transaction commit/abort, request/redacted log spine | No feature work should bypass CI |
| M1 - Identity ready | 2 | Register/verify/login/refresh/reset/logout and RBAC/lockout tests pass | User can access only approved roles/features |
| M2 - Catalog ready | 3 | Admin/Operator catalog, immutable routes, schedule/seat generation, and schedule cancellation pass | Staff ownership and inventory foundation are stable |
| M3 - Discovery ready | 4 | Search, trip detail, seat map, segment availability, and performance tests pass | Passenger UI can reach server-authoritative availability |
| M4 - Booking core ready | 5 | Idempotent holds, PNR, expiry, all-or-nothing allocation, and concurrency tests pass | **Zero double/partial bookings** |
| M5 - Payments ready | 6, first half | Hosted checkout, validated IPN, reconciliation, duplicate/late/mismatch flagging pass sandbox tests | No false payment confirmation |
| M6 - Operations ready | 6-7 | Cancellation, notifications, staff PNR, reports, audit, retention, and runbooks are complete | Staff and passenger workflows are supportable |
| M7 - Release-ready | 7 | UAT, load, security, accessibility, contract, legal, backup/PITR, monitoring, and rollback gates pass | MVP production approval |

## Critical path

M0 -> M1 -> M2 -> M3 -> M4 -> M5 -> M6 -> M7

## Release readiness criteria

- Every Must story has passing acceptance criteria.
- All 13 use cases have successful and negative scenario evidence.
- No unresolved high-severity correctness/security item remains.
- Formal OpenAPI and Zod contracts agree.
- Deployment and rollback can be demonstrated.
- Support staff have no-refund and flagged-payment scripts.
- D-30 legal review is signed off.
