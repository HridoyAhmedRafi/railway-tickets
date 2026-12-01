# Index and Query Strategy

Indexes are created with exact names only after the Better Auth version and generated core schema are pinned.

## Unique constraints

| Collection | Index | Enforcement |
|---|---|---|
| `user` | Better Auth unique email/token indexes | Generated and verified by Better Auth |
| `stations` | `{ code: 1 }` unique | Station codes |
| `trains` | `{ trainNumber: 1 }` unique | Train identity |
| `routes` | `{ trainId: 1, code: 1, version: 1 }` unique | Immutable route versions |
| `schedules` | `{ trainId: 1, serviceDate: 1 }` partial unique for `scheduled|completed` | One active schedule per train/date |
| `seats` | `{ scheduleId: 1, coachCode: 1, seatNumber: 1 }` unique | Physical seat identity |
| `bookings` | `{ pnr: 1 }` unique | PNR forever |
| `payments` | `{ tranId: 1 }` unique | Provider-attempt identity |
| `payments` | `{ providerPaymentId: 1 }` unique partial for strings | Provider validation identity |
| `payment_events` | `{ eventKey: 1 }` unique | IPN replay protection |
| `idempotency_keys` | `{ userId: 1, key: 1 }` unique | Booking replay |

Partial unique indexes must have identical, pinned filter expressions; a cancelled schedule must not block a replacement.

## Operational indexes

| Collection | Index | Query |
|---|---|---|
| `user` | `{ role: 1, status: 1 }` | Admin staff lists |
| `user` | `{ activeHoldBookingId: 1 }` sparse | Hold repair |
| `trains` | `{ operatorUserId: 1, active: 1 }` | Operator-owned catalog |
| `routes` | `{ trainId: 1, status: 1 }` | Published route lookup |
| `schedules` | `{ serviceDate: 1, status: 1 }` | Daily trip search |
| `schedules` | `{ departureAt: 1, status: 1 }` | Cutoff and completion jobs |
| `schedules` | `{ "routeSnapshot.stops.stationId": 1, serviceDate: 1, status: 1 }` | Candidate segment searches |
| `seats` | `{ scheduleId: 1 }` | Load a complete seat map |
| `seats` | `{ scheduleId: 1, "allocations.bookingId": 1 }` multikey | Cancel/confirm by booking |
| `bookings` | `{ userId: 1, createdAt: -1 }` | Passenger booking history |
| `bookings` | `{ userId: 1, status: 1 }` | Active hold lookup |
| `bookings` | `{ status: 1, paymentGraceUntil: 1 }` | Expiry batches |
| `bookings` | `{ scheduleId: 1, status: 1 }` | Schedule cancellation/occupancy |
| `payments` | `{ bookingId: 1, createdAt: -1 }` | Attempt history |
| `payments` | `{ status: 1, createdAt: 1 }` | Reconciliation |
| `payment_events` | `{ tranId: 1, receivedAt: -1 }` | Callback investigation |
| `email_outbox` | `{ status: 1, nextAttemptAt: 1 }` | Due email jobs |
| `job_outbox` | `{ status: 1, nextAttemptAt: 1 }` | Due jobs |
| `audit_logs` | `{ actorId: 1, createdAt: -1 }` | Actor history |
| `audit_logs` | `{ entityType: 1, entityId: 1, createdAt: -1 }` | Entity history |

TTL indexes:

| Collection | Date field | Expiry |
|---|---|---|
| `verification` | Better Auth expiry field | Better Auth managed |
| `session` | Better Auth expiry field | Better Auth managed |
| `idempotency_keys` | `expiresAt` | `0` seconds |
| `email_outbox` | `expiresAt` | `0` seconds |
| `job_outbox` | `expiresAt` | `0` seconds |
| `payment_events` | `receivedAt` or `expiresAt` | 365 days |
| `audit_logs` | `createdAt` | 365 days |

TTL is cleanup only. It must not decide payment grace, hold expiry, booking cancellation, or inventory availability.

## Search and seat-map strategy

Search is a two-stage read:

1. Query candidate schedules from indexed origin/destination station IDs, service date, and status.
2. Load only seats for the candidate schedules and evaluate blocking allocations for the requested `[fromSeq, toSeq)` interval.

Do not scan all allocations in application code for route-wide availability. `allocations` is embedded so booking creation and cancellation remain atomic, while schedule-scoped seat reads remain bounded.

At the pilot scale, use projections and cap the seat-map response. If high-latency seat-map scans occur, the first optimization is a schedule/segment availability summary cache outside MongoDB, but it is never authoritative. Redis is not an inventory lock and must not accept stale bookings.

## Transaction and write tuning

- One seat update is an atomic document compare-and-set.
- Sort candidate seat IDs before updates to reduce deadlock and write conflicts.
- Use transaction `snapshot`/majority reads and majority write concern for booking-critical writes.
- Use bounded retry only for transient transaction/write-conflict codes.
- Keep transactions short: no provider HTTP or email calls inside transactions.
- Payment/IPN transactions should insert or find replay evidence before any state transition.

## Capacity monitoring

Track:

- Atlas CPU and IOPS
- transaction duration and abort count
- write conflicts by booking and payment operation
- slow search and seat-map queries
- index size and collection growth
- TTL deletion backlog
- failed or stale hold cleanup

Official MongoDB guidance:

- <https://www.mongodb.com/docs/manual/core/indexes/index-types/index-unique/>
- <https://www.mongodb.com/docs/manual/core/index-ttl/>
- <https://www.mongodb.com/docs/manual/core/transactions/>
