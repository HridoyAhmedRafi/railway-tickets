# Database Design

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
>
> **Implementation alignment:** The selected backend language is **TypeScript**, and Zod is authoritative for API validation. This database design does not use an ODM. MongoDB JSON Schema validation is also recommended for invariant fields. The existing [Technology Stack](../02-architecture/TECH-STACK.md) text that says JavaScript backend is inconsistent with this request and must be corrected before implementation.
> **Related:** [PRD](../00-governance/PRD.md) · [Architecture](../02-architecture/ARCHITECTURE.md) · [API](../04-api/API.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [User Flows](../01-product/USER-FLOWS.md) · [Security](../05-quality/SECURITY.md) · [Edge Cases](../01-product/EDGE-CASES.md) · [Roadmap](../06-execution/ROADMAP.md) · [Testing](../05-quality/TESTING.md) · [Project Reference](../00-governance/PROJECT_REFERENCE.md)

---

## 1. Storage choice

**MongoDB Atlas, replica set required.** Transactions are used for booking creation, payment confirmation, and cancellation. A standalone MongoDB deployment cannot provide the required atomicity.

Baseline cluster: **M10** (dedicated, predictable IOPS) for production. Development and CI use a single-node replica set (`mongodb-memory-server` with `replSet`, or Docker with `--replSet rs0`).

Conventions:

- Database name: `rtbs`.
- All timestamps are UTC `Date`.
- Money is an integer in **poisha** (1 BDT = 100 poisha) with an explicit `currency: "BDT"`.
- IDs are MongoDB `ObjectId` unless noted. Public responses expose them as strings.
- Field names are `camelCase`.
- Every mutable document has `createdAt` and `updatedAt`.
- Soft deletion is not used for financial records; status fields are used instead.

---

## 2. Collection map

| Collection | Purpose | Approx. growth |
|---|---|---|
| `user` | Better Auth identity + RTBS role/profile fields; no duplicate custom identity collection | Low |
| `session`, `account`, `verification` | Better Auth-managed identity records | Medium |
| `stations` | Station catalog | Tiny |
| `trains` | Train + coach templates | Tiny |
| `routes` | Versioned route + flat fare | Tiny |
| `schedules` | A train on a service date | Medium |
| `seats` | One document per physical seat per schedule | High, pruned |
| `bookings` | Purchase aggregate | Medium |
| `payments` | SSLCOMMERZ attempts | Medium |
| `payment_events` | Raw IPN/reconciliation evidence | Medium, TTL |
| `email_outbox` | Durable email jobs | Medium, TTL |
| `job_outbox` | Durable non-email jobs | Low, TTL |
| `audit_logs` | Staff and money/seat actions | High, TTL |
| `idempotency_keys` | Request replay protection | Medium, TTL |
| `app_settings` | Operational toggles | Single document |

---

## 3. Schemas

### 3.1 `user` — canonical identity and profile

```json
{
  "_id": "ObjectId",
  "name": "Rahim Uddin",
  "email": "rahim@example.com",
  "phone": "+8801712345678",
  "passwordHash": "$argon2id$...",
  "role": "passenger",
  "status": "active",
  "emailVerifiedAt": "2026-11-29T09:00:00.000Z",
  "activeHoldBookingId": "ObjectId | null",
  "activeHoldExpiresAt": "Date | null",
  "mustResetPassword": false,
  "failedLoginCount": 0,
  "lockedUntil": null,
  "lastLoginAt": "2026-11-29T09:05:00.000Z",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

- `email` is stored lowercased and trimmed.
- `role` ∈ `passenger | train_operator | admin`.
- `status` ∈ `active | suspended`.
- `activeHoldBookingId` / `activeHoldExpiresAt` enforce **one active hold per user** atomically. `activeHoldExpiresAt` is set to the booking's `paymentGraceUntil`, not `holdExpiresAt`, so a new hold cannot start while the previous one can still be paid.
- `mustResetPassword` is set when a passenger is promoted to a staff role; login is blocked until a 12+ character password is set.
- `phone` is optional at registration but required for a completed booking contact.
- No MFA fields in MVP (D-19).

### 3.2 Better Auth-managed collections

Use the Better Auth MongoDB adapter, passing the MongoDB `Db` and replica-set `MongoClient` to enable adapter transactions. Pin the exact Better Auth version before generating or verifying schema. The core collection names are typically `user`, `session`, `account`, and `verification`; exact generated fields and plugin fields must come from the selected version.

RTBS-specific fields are additional fields on `user`, not a separate `users` collection:

- `role`: `passenger | train_operator | admin`
- `status`: `active | suspended`
- `phone`: optional or null
- `activeHoldBookingId`: ObjectId or null
- `activeHoldExpiresAt`: Date or null
- `mustResetPassword`: boolean, default `false`
- `failedLoginCount`: non-negative integer, default `0`
- `lockedUntil`: Date or null
- `lastLoginAt`: Date or null

Compatibility requirements:

- Configure a unique normalized email and let the adapter create/verify its required indexes.
- Map Better Auth verification and reset state to the selected core schema rather than duplicating token collections.
- Revoke sessions on password reset, role/status changes, and staff promotion.
- Keep staff 8-hour absolute session lifetime and passenger 30-day lifetime configurable in Better Auth, if supported by the pinned version.
- Better Auth adapter hooks must not call external email/provider services in database transaction callbacks; external work belongs in `after` hooks or the outbox.
- Do not mix `mongoAdapter(db)` and `mongoAdapter(db, { client })` modes. Production, staging, and CI must pass `client` for transaction support.

Official references:

- <https://www.better-auth.com/docs/adapters/mongo>
- <https://www.better-auth.com/docs/concepts/database>

### 3.3 `stations`

```json
{
  "_id": "ObjectId",
  "code": "DHK",
  "name": "Dhaka",
  "city": "Dhaka",
  "timezone": "Asia/Dhaka",
  "active": true,
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

- `code` is uppercase, 2–8 characters, unique.
- Timezone is stored per station; schedule times are computed in `Asia/Dhaka` and stored as UTC.

### 3.4 `trains`

```json
{
  "_id": "ObjectId",
  "name": "Dhaka Express",
  "number": "EX-101",
  "trainNumber": "EX-101",
  "origin": "Dhaka",
  "destination": "Chattogram",
  "departureTime": "08:30",
  "arrivalTime": "17:45",
  "timezone": "Asia/Dhaka",
  "fare": {
    "amountMinor": 85000,
    "currency": "BDT"
  },
  "operatorUserId": "ObjectId | null",
  "createdByUserId": "ObjectId | null",
  "createdByEmail": "string | null",
  "coachTemplates": [
    {
      "code": "A",
      "rows": 25,
      "columns": 4,
      "seatCount": 100,
      "positionMap": ["window", "aisle", "aisle", "window"]
    }
  ],
  "capacity": 100,
  "confirmedCount": 37,
  "active": true,
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

- `trainNumber` is unique.
- `number` is the display field used by the supplied train record and must equal `trainNumber`; `trainNumber` remains the canonical indexed identifier used elsewhere in this design.
- `origin`, `destination`, `departureTime`, `arrivalTime`, `timezone`, and `fare` are train-level display/default fields matching the supplied schema. A train's published route and dated schedule snapshots remain authoritative for booking, cutoff, and charged-fare decisions.
- `departureTime` and `arrivalTime` use `HH:mm` local time in the IANA `timezone`; persisted schedule timestamps remain UTC BSON `Date` values.
- `fare.amountMinor` is integer poisha and `fare.currency` is `BDT`. Published route/schedule fare snapshots govern existing journeys.
- `capacity` is the configured seat capacity and must equal the sum of `coachTemplates[].seatCount`. A schedule's generated seats and coach snapshot govern that service's actual capacity.
- `confirmedCount` is a denormalized display summary, not an inventory lock or availability source. Recompute it from confirmed booking/seat data; booking and availability decisions must use schedule-scoped allocations.
- `operatorUserId` references a user with role `train_operator`, or `null` if unassigned. Admin can manage all trains and is the only role that may reassign ownership.
- `createdByUserId` and `createdByEmail` record the account that added the train. They are set once on create and are never changed by edits, so ownership of a record stays traceable. Legacy trains created before this field may have `null`.
- Seat numbers are generated `1..seatCount`; `row = ceil(n / columns)`, `column = ((n - 1) % columns) + 1`.
- `positionMap[column - 1]` gives the seat position for the seat map.

### 3.5 `routes`

```json
{
  "_id": "ObjectId",
  "trainId": "ObjectId",
  "code": "SUBARNA-DHK-CTG",
  "version": 1,
  "name": "Dhaka–Chattogram",
  "stops": [
    { "seq": 0, "stationId": "ObjectId", "offsetMinutes": 0, "distanceKm": 0 },
    { "seq": 1, "stationId": "ObjectId", "offsetMinutes": 90, "distanceKm": 120 },
    { "seq": 2, "stationId": "ObjectId", "offsetMinutes": 300, "distanceKm": 320 }
  ],
  "fareMinor": 120000,
  "status": "published",
  "publishedAt": "Date",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

- `stops[].seq` is contiguous from `0`.
- `fareMinor` is the **flat fare per passenger for any journey on this route** (D-06). It does not vary by distance or class.
- A published route is immutable. Changes create a new `version`.
- Unique: `{ trainId, code, version }`.
- A schedule snapshots the route (stops + fare) so later route edits cannot change existing bookings.

### 3.6 `schedules`

```json
{
  "_id": "ObjectId",
  "trainId": "ObjectId",
  "routeId": "ObjectId",
  "serviceDate": "2026-12-01",
  "departureAt": "2026-12-01T06:00:00.000Z",
  "arrivalAt": "2026-12-01T11:00:00.000Z",
  "routeSnapshot": {
    "code": "SUBARNA-DHK-CTG",
    "version": 1,
    "stops": [
      { "seq": 0, "stationId": "ObjectId", "offsetMinutes": 0 },
      { "seq": 1, "stationId": "ObjectId", "offsetMinutes": 90 },
      { "seq": 2, "stationId": "ObjectId", "offsetMinutes": 300 }
    ],
    "fareMinor": 120000
  },
  "coaches": [
    { "code": "A", "rows": 18, "columns": 4, "seatCount": 72, "positionMap": ["window", "aisle", "aisle", "window"] }
  ],
  "status": "scheduled",
  "cancelledAt": null,
  "cancellationReason": null,
  "createdBy": "ObjectId",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

- `serviceDate` is the **origin departure** local `Asia/Dhaka` date in `YYYY-MM-DD`.
- `schedules.departureAt` is the **origin** departure; `schedules.arrivalAt` is the **final stop** arrival. Segment times are derived from `routeSnapshot.stops[].offsetMinutes`.
- Unique (partial): `{ trainId, serviceDate }` where `status` is `scheduled` or `completed` (A-02: one active schedule per train per date). A cancelled schedule does not block a replacement for the same date.
- `status` ∈ `scheduled | cancelled | completed`.
- `completed` may be set by a cron job after arrival; it is informational only.

### 3.7 `seats`

```json
{
  "_id": "ObjectId",
  "scheduleId": "ObjectId",
  "coachCode": "A",
  "seatNumber": "12",
  "row": 3,
  "column": 4,
  "position": "window",
  "allocations": [
    {
      "bookingId": "ObjectId",
      "passengerIndex": 0,
      "fromSeq": 0,
      "toSeq": 2,
      "status": "held",
      "holdExpiresAt": "2026-12-01T05:50:00.000Z",
      "paymentGraceUntil": "2026-12-01T05:52:00.000Z",
      "createdAt": "Date"
    }
  ],
  "createdAt": "Date"
}
```

- Unique: `{ scheduleId, coachCode, seatNumber }`.
- `allocations` is bounded by the number of journeys sold on that seat. Old `released`/`expired` entries are pruned by the expiry cron.
- A seat document exists for every seat on every schedule; it is the concurrency control point.

**Blocking predicate** (used by availability and conditional updates):

```text
status = "confirmed"
OR (status = "held" AND paymentGraceUntil > now)
```

Combined with segment overlap:

```text
a.fromSeq < b.toSeq AND b.fromSeq < a.toSeq
```

### 3.8 `bookings`

```json
{
  "_id": "ObjectId",
  "pnr": "K7M2Q9X4T8",
  "userId": "ObjectId",
  "scheduleId": "ObjectId",
  "trainId": "ObjectId",
  "routeId": "ObjectId",
  "journey": {
    "fromSeq": 0,
    "toSeq": 2,
    "fromStationId": "ObjectId",
    "toStationId": "ObjectId",
    "departureAt": "2026-12-01T06:00:00.000Z",
    "arrivalAt": "2026-12-01T09:30:00.000Z",
    "serviceDate": "2026-12-01"
  },
  "passengers": [
    {
      "passengerId": "UUID",
      "name": "Rahim Uddin",
      "age": 34,
      "gender": "male",
      "seatId": "ObjectId",
      "coachCode": "A",
      "seatNumber": "12"
    }
  ],
  "farePerPassengerMinor": 120000,
  "passengerCount": 1,
  "totalMinor": 120000,
  "currency": "BDT",
  "status": "pending_payment",
  "holdExpiresAt": "2026-12-01T05:50:00.000Z",
  "paymentGraceUntil": "2026-12-01T05:52:00.000Z",
  "confirmedAt": null,
  "cancelledAt": null,
  "cancellationReason": null,
  "cancelledBy": null,
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

- `pnr` is 10 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, cryptographically random, unique forever.
- `journey.departureAt` / `journey.arrivalAt` are the **boarding station** and **destination station** times, derived from the schedule snapshot. `journey.serviceDate` copies the schedule's origin service date.
- `status` ∈ `pending_payment | confirmed | cancelled | expired`.
- `totalMinor = farePerPassengerMinor × passengerCount`; there is no tax or fee.
- `passengers` contains 1–4 entries.
- Passenger PII is retained for 1 year, then anonymised (D-15).
- `cancelledBy` is a user ID or the literal `"system"` for schedule cancellation/expiry.

### 3.9 `payments`

```json
{
  "_id": "ObjectId",
  "bookingId": "ObjectId",
  "userId": "ObjectId",
  "provider": "sslcommerz",
  "tranId": "RTBS-66f1a2b3c4d5e6f7-a1b2c3",
  "providerPaymentId": "VAL-123456789",
  "amountMinor": 120000,
  "currency": "BDT",
  "status": "initiated",
  "gatewayUrl": "https://sandbox.sslcommerz.com/gwprocess/...",
  "validation": {
    "valId": "VAL-123456789",
    "status": "VALID",
    "amount": "1200.00",
    "currency": "BDT",
    "validatedAt": "Date"
  },
  "failureReason": null,
  "flaggedReason": null,
  "adminNote": null,
  "paidAt": null,
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

- `tranId` is unique.
- `status` ∈ `initiated | pending | succeeded | failed | cancelled | flagged`.
- `flagged` means money may have been taken but the booking cannot be confirmed; admin resolves offline. **No refund API is called in MVP.**
- Raw card/wallet data is never stored.

### 3.10 `payment_events`

```json
{
  "_id": "ObjectId",
  "provider": "sslcommerz",
  "eventKey": "ipn:RTBS-...:VAL-...:VALID",
  "tranId": "RTBS-...",
  "valId": "VAL-...",
  "eventType": "ipn | redirect_success | redirect_fail | redirect_cancel | reconcile",
  "reportedStatus": "VALID",
  "amountMinor": 120000,
  "currency": "BDT",
  "payloadRedacted": { "cardType": "VISA", "bankTranId": "..." },
  "outcome": "processed | ignored | orphan | error",
  "receivedAt": "Date",
  "processedAt": "Date"
}
```

- Unique `eventKey` for replay protection.
- `payloadRedacted` removes card numbers, tokens, and customer PII that is not needed.

### 3.11 `email_outbox`

```json
{
  "_id": "ObjectId",
  "type": "booking_confirmation",
  "to": "rahim@example.com",
  "template": "booking-confirmation",
  "data": { "pnr": "K7M2Q9X4T8", "totalMinor": 120000 },
  "status": "pending",
  "attempts": 0,
  "nextAttemptAt": "Date",
  "lockedUntil": null,
  "lockedBy": null,
  "providerMessageId": null,
  "lastError": null,
  "createdAt": "Date",
  "updatedAt": "Date",
  "sentAt": null,
  "expiresAt": "Date"
}
```

- `expiresAt` is `createdAt + 30 days` and backs a TTL index.
- Types: `email_verification`, `password_reset`, `booking_confirmation`, `booking_cancellation`, `schedule_cancellation`, `payment_flagged_admin`.

### 3.12 `job_outbox`

```json
{
  "_id": "ObjectId",
  "type": "schedule_cancellation",
  "payload": { "scheduleId": "ObjectId", "reason": "Flooding" },
  "status": "pending",
  "attempts": 0,
  "nextAttemptAt": "Date",
  "lockedUntil": null,
  "lockedBy": null,
  "lastError": null,
  "createdAt": "Date",
  "updatedAt": "Date",
  "expiresAt": "Date"
}
```

### 3.13 `audit_logs`

```json
{
  "_id": "ObjectId",
  "actorId": "ObjectId",
  "actorRole": "admin",
  "action": "booking.cancel",
  "entityType": "booking",
  "entityId": "ObjectId",
  "before": { "status": "confirmed" },
  "after": { "status": "cancelled" },
  "reason": "Passenger requested cancellation",
  "requestId": "req_...",
  "ipHash": "sha256-hex",
  "userAgent": "string",
  "createdAt": "Date"
}
```

- Append-only. No update or delete endpoints.
- Sensitive values are redacted before writing.

### 3.14 `idempotency_keys`

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId",
  "key": "client-generated-uuid",
  "requestHash": "sha256-hex",
  "status": "completed",
  "responseStatus": 201,
  "responseBody": { "id": "ObjectId", "pnr": "..." },
  "createdAt": "Date",
  "expiresAt": "Date"
}
```

- Unique `{ userId, key }`.
- TTL on `expiresAt` (24 hours).
- A replayed key with a different `requestHash` returns `409 IDEMPOTENCY_KEY_REUSED`.

### 3.15 `app_settings`

```json
{
  "_id": "global",
  "holdMinutes": 10,
  "graceMinutes": 2,
  "maxPassengers": 4,
  "bookingCutoffMinutes": 5,
  "maxActiveHolds": 1,
  "updatedAt": "Date",
  "updatedBy": "ObjectId"
}
```

These mirror the locked defaults. All values are fixed for the MVP; the document is seeded at deploy time and is read-only at runtime. Changing a value requires a deployment and affects only **new** bookings; existing bookings keep their snapshotted deadlines.

---

## 4. Indexes

| Collection | Index | Type | Purpose |
|---|---|---|---|
| `user` | Better Auth-generated unique email index | unique | Login / registration |
| `user` | `{ role: 1, status: 1 }` | normal | Admin lists |
| `user` | `{ activeHoldBookingId: 1 }` | sparse | Hold lookup |
| `stations` | `{ code: 1 }` | unique | Search by code |
| `trains` | `{ trainNumber: 1 }` | unique | Catalog |
| `trains` | `{ operatorUserId: 1, active: 1 }` | normal | Operator scope |
| `routes` | `{ trainId: 1, code: 1, version: 1 }` | unique | Route versions |
| `routes` | `{ trainId: 1, status: 1 }` | normal | Publish flow |
| `schedules` | `{ trainId: 1, serviceDate: 1 }` | unique, partial (`status` in `scheduled`,`completed`) | One active schedule per train/day |
| `schedules` | `{ departureAt: 1, status: 1 }` | normal | Search/expiry |
| `schedules` | `{ serviceDate: 1, "routeSnapshot.stops.stationId": 1 }` | multikey | Segment search |
| `seats` | `{ scheduleId: 1, coachCode: 1, seatNumber: 1 }` | unique | Seat identity |
| `seats` | `{ scheduleId: 1, "allocations.bookingId": 1 }` | multikey | Booking confirmation/cancel |
| `bookings` | `{ pnr: 1 }` | unique | PNR lookup |
| `bookings` | `{ userId: 1, createdAt: -1 }` | normal | My bookings |
| `bookings` | `{ userId: 1, status: 1 }` | normal | Active hold check |
| `bookings` | `{ status: 1, paymentGraceUntil: 1 }` | normal | Expiry cron |
| `bookings` | `{ scheduleId: 1, status: 1 }` | normal | Schedule cancellation |
| `bookings` | `{ createdAt: 1 }` | normal | Reports/retention |
| `payments` | `{ tranId: 1 }` | unique | IPN lookup |
| `payments` | `{ bookingId: 1, createdAt: -1 }` | normal | Booking payment history |
| `payments` | `{ status: 1, createdAt: 1 }` | normal | Reconciliation |
| `payments` | `{ providerPaymentId: 1 }` | unique, partial (`$type: "string"`) | Validation lookup |
| `payment_events` | `{ eventKey: 1 }` | unique | Replay protection |
| `payment_events` | `{ tranId: 1, receivedAt: -1 }` | normal | Investigation |
| `payment_events` | `{ receivedAt: 1 }` | TTL 365d | Retention |
| `email_outbox` | `{ status: 1, nextAttemptAt: 1 }` | normal | Due jobs |
| `email_outbox` | `{ expiresAt: 1 }` | TTL 0s | Retention |
| `job_outbox` | `{ status: 1, nextAttemptAt: 1 }` | normal | Due jobs |
| `job_outbox` | `{ expiresAt: 1 }` | TTL 0s | Retention |
| `audit_logs` | `{ createdAt: 1 }` | TTL 365d | Retention |
| `audit_logs` | `{ actorId: 1, createdAt: -1 }` | normal | Actor history |
| `audit_logs` | `{ entityType: 1, entityId: 1, createdAt: -1 }` | normal | Entity history |
| `idempotency_keys` | `{ userId: 1, key: 1 }` | unique | Replay protection |
| `idempotency_keys` | `{ expiresAt: 1 }` | TTL 0s | Cleanup |

TTL notes:

- TTL deletion runs on a background cycle (roughly every 60 seconds) and deletes whole documents. Correctness must never depend on TTL timing.
- `payment_events` and `audit_logs` TTLs implement the 1-year retention.
- `email_outbox`/`job_outbox` use `expiresAt` so only completed work is removed after 30 days.

---

## 5. Transaction boundaries

### 5.1 Create booking

Collections touched: `user`, `schedules` (read), `seats`, `bookings`, `idempotency_keys`, `audit_logs`.

1. Claim `user.activeHoldBookingId` conditionally.
2. Re-read schedule/route snapshot.
3. Conditionally push allocations to each seat.
4. Insert booking.
5. Insert audit record.
6. Mark idempotency key completed.

Any failure aborts all writes, including the hold slot.

### 5.2 Confirm payment

Collections touched: `payments`, `bookings`, `seats`, `user`, `email_outbox`, `audit_logs`, `payment_events`.

1. Load payment and booking.
2. Validate grace and status.
3. Update allocations `held → confirmed` for this booking.
4. Update booking `confirmed`.
5. Update payment `succeeded`.
6. Clear user hold slot.
7. Insert confirmation email.
8. Insert audit record and payment event.

### 5.3 Cancel booking

Collections touched: `bookings`, `seats`, `user`, `email_outbox`, `audit_logs`.

1. Conditionally update booking `confirmed|pending_payment → cancelled`.
2. Pull matching allocations from seats (or mark them `released`).
3. Clear user hold slot if it matches.
4. Insert cancellation email.
5. Insert audit record.

No payment or refund collection is touched.

### 5.4 Expire holds

Collections touched: `bookings`, `seats`, `user`, `audit_logs`.

Batch of up to 50:

1. Find `pending_payment` bookings with `paymentGraceUntil <= now`.
2. For each, transactionally set `expired`, pull matching allocations, clear hold slot.
3. Continue on per-booking errors; log and retry next run.

### 5.5 Cancel schedule

Two-phase to stay within serverless limits:

1. **Request transaction:** set `schedules.status = cancelled`, insert `job_outbox` `schedule_cancellation`, insert audit.
2. **Cron job:** process affected confirmed bookings in batches of 25. Each booking uses the cancel-booking transaction with `cancelledBy = "system"` and a schedule-cancellation email.

If the cron job dies mid-way, it resumes from pending bookings; each cancellation is idempotent.

---

## 6. Invariants

| ID | Invariant | Enforcement |
|---|---|---|
| I-01 | A seat has no two blocking allocations with overlapping segments | Conditional update inside a transaction |
| I-02 | A confirmed booking has exactly `passengerCount` confirmed allocations | Confirmation checks updated count |
| I-03 | `totalMinor = farePerPassengerMinor × passengerCount` | Server-side calculation; no client amounts |
| I-04 | A booking is never `confirmed` without a `succeeded` payment | Confirmation transaction |
| I-05 | A payment never confirms a booking after `paymentGraceUntil` | Grace check |
| I-06 | A user has at most one active hold | Conditional update on Better Auth `user` |
| I-07 | PNR is unique forever | Unique index + retry on duplicate key |
| I-08 | A seat belongs to exactly one schedule | `scheduleId` + unique seat identity |
| I-09 | A schedule has exactly the seats generated from its coach snapshot | Schedule creation + integrity check |
| I-10 | Cancelled/expired bookings have no blocking allocations | Cancellation/expiry transaction |
| I-11 | Money is stored only in integer poisha | Schema validation + code review |
| I-12 | No card data is stored | Hosted checkout; payload redaction |

A nightly integrity check (read-only) reports:

- seats with overlapping blocking allocations;
- confirmed bookings whose allocation count differs from `passengerCount`;
- succeeded payments without a confirmed/flagged booking;
- pending bookings past grace;
- seats whose count differs from the schedule coach snapshot.

---

## 7. Capacity and sizing

Assumptions for the pilot:

| Item | Value |
|---|---|
| Schedules per day | ≤ 50 |
| Coaches per train | 4–8 |
| Seats per coach | 40–80 |
| Seats per schedule | ~300–500 |
| Booking attempts per minute (peak) | 20 |
| Successful bookings per day | ~2,000 |
| Seat documents per day | ~20,000 |
| Seat documents retained (30 days post-departure) | ~600,000 |
| Bookings per year | ~730,000 |
| Payments per year | ~800,000 |
| Audit logs per year | ~2–5 million |

Mitigations:

- Delete `seats` for schedules more than **30 days past departure**; booking passenger rows keep the seat number for history.
- Keep `bookings` and `payments` for 1 year, then anonymise.
- TTL indexes keep tokens, idempotency keys, and events bounded.
- Monitor Atlas document counts, index sizes, and slow queries.

Atlas tier guidance:

| Environment | Tier | Notes |
|---|---|---|
| Local | Docker single-node replSet | Transactions enabled |
| CI | `mongodb-memory-server` replSet | Ephemeral |
| Staging | M10 | Production-like |
| Production | M10, autoscale storage | Upgrade to M20 if CPU > 70% sustained |

---

## 8. Data lifecycle

| Data | Retention | Mechanism |
|---|---|---|
| Better Auth sessions | Passenger limit 30 days; staff absolute limit 8 hours | Better Auth/TTL |
| Email/reset tokens | 24 h / 30 min | TTL |
| Idempotency keys | 24 h | TTL |
| Email/job outbox | 30 days after creation | TTL on `expiresAt` |
| Payment events | 1 year | TTL |
| Audit logs | 1 year | TTL |
| Seat documents | Departure + 30 days | Scheduled cleanup |
| Bookings | 1 year, then anonymise | Scheduled job |
| Payments | 1 year, then anonymise | Scheduled job |
| Users | Until account deletion + 30 days | Account deletion job |

**Anonymisation** replaces passenger names with `REDACTED`, clears phone numbers from booking snapshots, and keeps non-identifying financial fields (amount, status, timestamps) for reconciliation. The PNR is retained: it is a random, non-identifying code, and keeping it preserves the unique-forever invariant (I-07). Legal review is required before launch (D-30).

---

## 9. Backup and recovery

- Atlas continuous backup with point-in-time recovery (PITR) enabled.
- Daily snapshot retained for 7 days; weekly snapshot retained for 4 weeks.
- Restore drill quarterly: restore to a staging cluster and run the integrity check.
- Because payments are external, a restore can lose the local record of a successful payment. The reconciliation job re-queries SSLCOMMERZ by `tran_id` and repairs the state.
- Never restore a production dump into a lower environment without anonymising PII.

---

## 10. Validation and concurrency rules

### 10.1 MongoDB JSON Schema validation

Use collection validators for invariants that can be expressed structurally. Zod remains the API boundary and TypeScript type source. MongoDB validation is a second database-level guard, not a replacement for Zod.

Minimum validator rules:

- `stations.code`: string, 2–8 uppercase letters/numbers; unique index.
- `trains.trainNumber`: non-empty string; unique index.
- `trains.number`: non-empty string and equal to `trains.trainNumber`; `origin` and `destination`: non-empty strings; departure/arrival times: valid `HH:mm`; `timezone`: valid IANA timezone; `fare.amountMinor`: integer 1–10,000,000 and `fare.currency`: `BDT`; `capacity`: positive integer equal to the sum of coach template seat counts; `confirmedCount`: non-negative integer.
- `routes.stops`: array; first `seq` is `0`; consecutive entries have increasing `seq`; fare is integer 1–10,000,000.
- `schedules.serviceDate`: string matching `YYYY-MM-DD`; `status` in the approved enum.
- `seats.seatNumber`: non-empty string; allocation `fromSeq < toSeq`; allocation status in the approved enum.
- `bookings.passengers`: array length 1–4; age integer 1–120; gender in `male | female | other`.
- `bookings.status`: approved enum only; `passengerCount` integer 1–4; `totalMinor` equals fare × passenger count.
- `payments.amountMinor`: integer non-negative; `currency === "BDT"`; status approved enum.
- `idempotency_keys.requestHash` and `key`: non-empty strings.

Do not store decimal fares or decimal poisha. BSON `Date` is required for every timestamp. Add/update validators with `collMod`; start with moderate severity and move to strict `error` enforcement after integrity verification.

### 10.2 Seat allocation as a compare-and-set operation

A seat is the concurrency control document. For every requested seat, the allocation update must atomically prove that no existing blocking allocation overlaps the requested segment:

```text
nor:
  allocations:
    elem with
      fromSeq < requested.toSeq
      and requested.fromSeq < toSeq
      and (status == "confirmed"
           or (status == "held" and paymentGraceUntil > serverNow))
```

Only if that predicate is satisfied may the transaction append one allocation per passenger. Each seat update must match exactly one document and add its allocation in the same transaction.

The transaction is all-or-nothing. MongoDB retryable write errors and transient transaction errors are retryable only by replaying the complete state machine. A retry must re-evaluate the server clock, schedule, hold slot, and seat predicate; it must not reuse a stale availability response. Sorting seat IDs reduces write-order deadlock risk, but MongoDB transaction retryable rules remain required.

### 10.3 Hold slot invariant

The canonical hold slot is the `activeHoldBookingId` and `activeHoldExpiresAt` fields on the Better Auth `user` document. A hold claim must be conditional on no hold that is still before its `paymentGraceUntil`. If the previous hold is expired by server time, it may be cleared and replaced in the same transaction.

The allocation itself is the stronger inventory truth. The user field is a UX/invariant optimization and must never be used alone to decide availability.

### 10.4 Payment idempotency

Provider transaction identity is `tranId`, unique in `payments`. Callback replay is protected by `payment_events.eventKey` plus a conditional state transition. Exactly one attempt may move `pending_payment -> confirmed`; the same IPN may only observe the already-confirmed state and return an idempotent result.

A second successful payment for the same booking is `flagged`, never confirmed twice and never automatically refunded. Amount/currency mismatch is `flagged`. A successful callback after grace, departure, cancellation, expiry, or seat release is `flagged`; it must not revive the booking.

### 10.5 Official MongoDB references

- <https://www.mongodb.com/docs/manual/core/transactions/>
- <https://www.mongodb.com/docs/manual/core/schema-validation/>
- <https://www.mongodb.com/docs/manual/core/index-unique/>
- <https://www.mongodb.com/docs/manual/core/index-ttl/>
- <https://www.mongodb.com/docs/manual/reference/read-concern/>
- <https://www.mongodb.com/docs/manual/reference/write-concern/>

---

## 11. Local development

```text
docker run --name rtbs-mongo -p 27017:27017 -d mongo:7 --replSet rs0
docker exec -it rtbs-mongo mongosh --eval "rs.initiate()"
```

Connection string:

```text
mongodb://localhost:27017/rtbs?replicaSet=rs0
```

Seed script creates:

- one admin, one train operator, one passenger;
- 6 stations;
- 1 train with 6 coaches;
- 1 published route with 5 stops and a flat fare;
- schedules for the next 14 days with seats.

---

*End of Database Design. Revision 2 reflects the locked MVP. No application code has been written.*
