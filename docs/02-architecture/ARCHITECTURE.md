# Architecture

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Related:** [PRD](../00-governance/PRD.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [User Flows](../01-product/USER-FLOWS.md) · [Security](../05-quality/SECURITY.md) · [Edge Cases](../01-product/EDGE-CASES.md) · [Roadmap](../06-execution/ROADMAP.md) · [Testing](../05-quality/TESTING.md) · [Project Reference](../00-governance/PROJECT_REFERENCE.md)

---

## 1. Goals and constraints

RTBS must be small enough for one team to build and operate, yet correct on the two things that matter most:

1. **A seat is never sold twice for the same journey segment.**
2. **A booking is never confirmed without a verified payment.**

Constraints from the locked MVP:

| Constraint | Consequence |
|---|---|
| Single railway operator | No tenant isolation, no marketplace settlement |
| No fare classes, no VAT, no service fee | One flat fare per route; total = fare × passengers |
| No refunds | Cancellation releases seats but never calls a refund API |
| BDT + SSLCOMMERZ | One payment adapter; hosted checkout |
| Frontend on Vercel, API on Vercel, MongoDB Atlas | Serverless limits; no long-running worker |
| Vercel Cron only | Jobs must be short, idempotent, and safe to skip |
| ~500 concurrent users, ~20 bookings/min | One API deployment and a modest Atlas cluster are enough |
| 1-year retention | TTL indexes for transient data; scheduled anonymisation for bookings |

**Non-goals:** microservices, message brokers, Kubernetes, event sourcing, CQRS, multi-region active-active, native apps.

---

## 2. System context

```mermaid
flowchart LR
    P[Passenger browser] --> W[Next.js web app<br/>Vercel]
    S[Admin / Train Operator] --> W
    W -->|HTTPS JSON| A[Express API<br/>Vercel Serverless Function]
    A -->|MongoDB driver| DB[(MongoDB Atlas<br/>replica set)]
    A -->|Init / validate| PAY[SSLCOMMERZ]
    PAY -->|IPN + redirects| A
    A -->|Transactional outbox| DB
    C[Vercel Cron] -->|GET + CRON_SECRET| A
    A -->|Send email| MAIL[Email provider]
    A -->|Logs / errors| OBS[Sentry + Vercel logs]
```

## 2A. Detailed logical architecture

```mermaid
flowchart TB
    subgraph Browser["Browser"]
        PASS[Passenger UI]
        STAFF[Admin / Operator UI]
    end

    subgraph Web["Next.js on Vercel"]
        ROUTES[App Router pages]
        AUTHUI[Login / refresh / CSRF handling]
        APICLIENT[Typed API client]
    end

    subgraph API["Express API on Vercel"]
        MW[Request ID / Zod / Auth / RBAC / Rate limit]
        subgraph Modules["Business logic modules"]
            IDENTITY[Identity]
            CATALOG[Catalog]
            SCHEDULING[Scheduling]
            SEARCH[Search]
            BOOKING[Booking]
            PAYMENT[Payment]
            ADMIN[Admin / Reports]
            OUTBOX[Outbox / Cron jobs]
        end
        SHARED[Shared Zod contracts and error codes]
    end

    subgraph Data["MongoDB Atlas replica set"]
        USERS[(users / Better Auth identity records)]
        CAT[(stations / trains / routes / schedules)]
        INV[(seats / allocations)]
        SALES[(bookings / payments / payment_events)]
        OPS[(outbox / idempotency / audit / settings)]
    end

    PROVIDER[SSLCOMMERZ hosted checkout]
    EMAIL[Email provider adapter]
    REDIS[Upstash Redis]
    OBS[Sentry + structured logs]
    CRON[Vercel Cron]

    PASS --> ROUTES
    STAFF --> ROUTES
    ROUTES --> AUTHUI
    ROUTES --> APICLIENT
    APICLIENT -->|HTTPS JSON| MW
    MW --> Modules
    Modules --> SHARED
    IDENTITY --> USERS
    CATALOG --> CAT
    SCHEDULING --> CAT
    SCHEDULING --> INV
    SEARCH --> CAT
    SEARCH --> INV
    BOOKING --> INV
    BOOKING --> SALES
    BOOKING --> OPS
    PAYMENT --> SALES
    PAYMENT --> INV
    PAYMENT --> OPS
    ADMIN --> USERS
    ADMIN --> CAT
    ADMIN --> SALES
    ADMIN --> OPS
    OUTBOX --> OPS
    MW --> REDIS
    PAYMENT -->|Init / validation| PROVIDER
    PROVIDER -->|IPN / redirect| MW
    OUTBOX -->|Send transactional email| EMAIL
    CRON -->|Bearer secret| MW
    MW --> OBS
    Modules --> OBS
```

Trust boundaries:

- The browser is **untrusted**. Prices, availability, roles, and booking state are always resolved server-side.
- SSLCOMMERZ is **untrusted until validated**. An IPN payload is a hint, not proof.
- Vercel Cron is **authenticated by a shared secret** and treated like any other untrusted caller.
- MongoDB Atlas is the **system of record** for seats, bookings, and payments.

---

## 3. Deployment topology

Two Vercel projects from one monorepo:

| Project | Root | Runtime | Purpose |
|---|---|---|---|
| `rtbs-web` | `apps/web` | Next.js (Node runtime where needed) | Passenger and staff UI |
| `rtbs-api` | `apps/api` | Node.js serverless function wrapping Express | REST API, webhooks, cron endpoints |

Supporting services:

| Service | Choice | Notes |
|---|---|---|
| Database | MongoDB Atlas replica set (M10 baseline) | Transactions require a replica set |
| Rate limiting | Upstash Redis | Serverless-safe counters; in-memory fallback only for local dev |
| Payments | SSLCOMMERZ | Hosted checkout, IPN, validation API |
| Email | Provider-neutral adapter | Transactional email; the selected provider is isolated by the adapter |
| Errors | Sentry | API and web |
| DNS / TLS | Vercel | HTTPS only |

### 3.1 Why a serverless Express API is acceptable here

The workload is request/response with short transactions. There is no long-running work:

- Booking and payment confirmation transactions are bounded (≤4 seats).
- Hold expiry is **lazy**; the cron job is cleanup, not a correctness dependency.
- Emails are written to an outbox and sent by a cron-invoked endpoint in small batches.
- Schedule cancellation fans out through the outbox in batches.

Vercel function limits still apply. The API must:

- Reuse the MongoDB client across invocations (module-level singleton with `globalThis` guard).
- Keep each request under the configured function duration (target ≤10 s).
- Never rely on `setTimeout`, background threads, or in-process queues.
- Return `202` for work that is handed to the outbox.

### 3.2 Environment variables

| Variable | Used by | Notes |
|---|---|---|
| `MONGODB_URI` | API | Atlas connection string with `retryWrites=true&w=majority` |
| `BETTER_AUTH_SECRET` | API | Better Auth signing/encryption secret |
| `BETTER_AUTH_URL` | API | Public Better Auth API origin |
| `WEB_ORIGIN` | API | CORS allowlist |
| `SSLCOMMERZ_STORE_ID` | API | Sandbox and live values differ |
| `SSLCOMMERZ_STORE_PASSWORD` | API | Never exposed to the browser |
| `SSLCOMMERZ_SANDBOX` | API | `true` in non-production |
| `SSLCOMMERZ_IPN_URL` | API | Public API URL + `/api/v1/webhooks/sslcommerz/ipn` |
| `EMAIL_API_KEY` | API | Provider-neutral email adapter credential |
| `EMAIL_FROM` | API | Verified sender |
| `CRON_SECRET` | API | Bearer secret for cron endpoints |
| `SENTRY_DSN` | API/web | Optional in local dev |
| `UPSTASH_REDIS_REST_URL` / `TOKEN` | API | Rate limiting |
| `NEXT_PUBLIC_API_BASE_URL` | Web | API origin |

---

## 4. Repository layout

```text
railway-tickets/
├─ apps/
│  ├─ web/                    # Next.js App Router: passenger + staff UI
│  └─ api/                    # Express app + Vercel entry point
│     ├─ api/index.js         # Vercel serverless entry
│     └─ src/
│        ├─ modules/          # auth, catalog, search, booking, payment, admin
│        ├─ middleware/       # auth, rbac, validation, rate limit, errors
│        ├─ jobs/             # cron handlers (expire, email, reconcile)
│        └─ lib/              # db, logger, crypto, money, pnr
├─ packages/
│  ├─ shared/                 # Zod schemas, DTO types, error codes, constants
│  └─ config/                 # tsconfig, eslint, prettier
├─ docs/
└─ package.json               # npm workspaces
```

Rules:

- `apps/web` never imports API internals; it consumes `packages/shared` contracts.
- `apps/api` owns all business logic and database access.
- `packages/shared` contains no secrets and no database code.
- No circular dependencies between modules. Cross-module calls go through exported service interfaces.

---

## 5. Module boundaries

| Module | Owns | May call |
|---|---|---|
| **Identity** | Users, credentials, sessions, email verification, password reset, roles | Audit |
| **Catalog** | Stations, trains, coach templates, routes, route versions | Audit |
| **Scheduling** | Schedules, seat generation, schedule cancellation | Catalog, Booking, Outbox, Audit |
| **Search** | Trip search, availability, seat map | Scheduling |
| **Booking** | Holds, bookings, passengers, PNR, cancellation | Scheduling, Identity, Outbox, Audit |
| **Payment** | SSLCOMMERZ sessions, IPN processing, payment records, reconciliation | Booking, Outbox, Audit |
| **Admin** | Staff user management, booking lookup, reports, audit viewer | All read models |
| **Outbox** | Email jobs, schedule-cancellation jobs, leases | Email adapter |

Dependency direction is one-way. Booking does not import Payment; Payment calls Booking's exported confirmation/cancellation service. This keeps the payment provider replaceable.

### 5A. Frontend/backend boundary

The Next.js application owns presentation, browser session handling, route navigation, form interaction, and accessible UX states. It must consume only public `/api/v1` contracts and `packages/shared` schemas. It must not read MongoDB, calculate authoritative fares, apply role checks, or determine seat availability.

The Express API owns every security and business decision:

- Better Auth authentication/session lifecycle plus RTBS CSRF, role/status, and ownership checks.
- Zod validation and server-generated IDs, PNRs, fares, totals, deadlines, and timestamps.
- Catalog, route, schedule, seat, booking, payment, report, and audit state.
- MongoDB transactions and provider validation.
- Idempotency, rate limiting, and transactional outbox operations.

Browser state is not authoritative. On booking submission, payment-session creation, cancellation, and staff mutations, the API re-reads the database and applies the approved invariant checks.

### 5B. Authentication and authorization flow

```mermaid
sequenceDiagram
    participant U as Browser
    participant W as Next.js
    participant A as Express API
    participant D as MongoDB
    participant R as Redis
    U->>W: Register / login / refresh
    W->>A: HTTPS JSON + cookie where applicable
    A->>R: Check abuse/rate-limit rules
    A->>D: Read or write user/session state
    D-->>A: User, role, status, Better Auth session
    A-->>W: Better Auth secure session and approved access credential
    W-->>U: Protected route or login state
    U->>W: Protected action
    W->>A: Authorization Bearer token
    A->>D: Re-read role/status and resource ownership
    A->>R: Apply route-specific rate limit
    A-->>W: 200/404/403/400/423
```

- Better Auth owns credential verification and session lifecycle.
- The selected Better Auth access/session mode must implement the approved passenger and staff lifetime contract.
- Refresh/logout use secure Better Auth cookies plus CSRF and Origin checks where applicable.
- Staff sessions and role changes are subject to the 8-hour staff absolute-lifetime requirement.
- Object-level checks prevent passenger/staff IDOR.
- Staff PII actions require `X-Audit-Reason` and are written to `audit_logs`.

### 5C. Database interaction

MongoDB is the system of record. The API uses direct module repositories/services rather than exposing database internals to the web application.

| Operation | Collections | Consistency |
|---|---|---|
| Register/login/refresh/reset | users and Better Auth-managed identity/session records | Session and credential writes are bounded and audited where sensitive |
| Catalog/schedules | stations, trains, routes, schedules, seats | Schedule creation generates a complete seat set; schedule cancellation is two-phase |
| Search/seat map | schedules, seats | Reads live allocation state and ignores holds past grace |
| Create booking | users, schedules, seats, bookings, idempotency_keys, audit_logs | MongoDB transaction |
| Confirm payment | payments, bookings, seats, users, email_outbox, audit_logs, payment_events | MongoDB transaction after authoritative provider validation |
| Cancel/expire | bookings, seats, users, email_outbox, audit_logs | MongoDB transaction |
| Outbox/cron | email_outbox, job_outbox | Atomic lease claim plus bounded retry |
| Reports/audit | bookings, payments, schedules, seats, audit_logs | Read models; no writes inside report requests |

---

## 6. Core domain model

```mermaid
erDiagram
    USER ||--o{ BOOKING : places
    USER ||--o{ REFRESH_TOKEN : has
    STATION ||--o{ ROUTE_STOP : served_by
    TRAIN ||--o{ SCHEDULE : runs
    ROUTE ||--o{ ROUTE_STOP : contains
    ROUTE ||--o{ SCHEDULE : used_by
    SCHEDULE ||--o{ SEAT : generates
    SCHEDULE ||--o{ BOOKING : receives
    BOOKING ||--o{ PASSENGER : contains
    BOOKING ||--o{ PAYMENT : paid_by
    SEAT ||--o{ ALLOCATION : holds
    BOOKING ||--o{ ALLOCATION : owns
```

Key aggregates:

- **Schedule** — a train on a service date, with a route snapshot, coach layout, departure/arrival times, status.
- **Seat** — one physical seat on one schedule; its `allocations` array is the authoritative record of which booking owns which segment.
- **Booking** — one purchase for 1–4 passengers, with a PNR, journey snapshot, fare snapshot, status, and hold deadlines.
- **Payment** — one SSLCOMMERZ attempt, keyed by `tran_id`, with validation evidence.

### 6.1 Segment model

A route has ordered stops `0..n-1`. A journey is the half-open interval `[fromSeq, toSeq)`.

Two allocations conflict **iff**:

```text
a.fromSeq < b.toSeq  AND  b.fromSeq < a.toSeq
```

Adjacent journeys do not conflict: `[0,2)` and `[2,4)` share no travelled segment. This is what allows a seat to be resold after an intermediate stop.

### 6.2 Seat allocation state

Each allocation entry:

```json
{
  "bookingId": "66f1...",
  "passengerIndex": 0,
  "fromSeq": 0,
  "toSeq": 3,
  "status": "held",
  "holdExpiresAt": "2026-11-29T10:10:00.000Z",
  "paymentGraceUntil": "2026-11-29T10:12:00.000Z"
}
```

Statuses: `held`, `confirmed`, `released`, `expired`.

An allocation **blocks** a new journey when:

```text
status = confirmed
OR (status = held AND paymentGraceUntil > now)
```

`released` and `expired` never block. Expired holds therefore stop blocking **immediately at the grace boundary**, even if the cron job has not run.

---

## 7. Booking and seat allocation

### 7.1 Create booking

```mermaid
sequenceDiagram
    participant U as Passenger
    participant A as API
    participant DB as MongoDB
    U->>A: POST /bookings (Idempotency-Key)
    A->>DB: Load user, schedule, route
    A->>DB: Transaction
    Note over A,DB: 1. Acquire one active hold slot on user
    Note over A,DB: 2. Re-check segment and cutoff
    Note over A,DB: 3. Conditionally push allocations to seats
    Note over A,DB: 4. Insert booking (pending_payment)
    A-->>U: 201 booking + holdExpiresAt
```

Steps inside one transaction:

1. **Idempotency check.** Look up `(userId, Idempotency-Key)`. If a completed record exists, return the stored response. If a record is in progress, return `409 IDEMPOTENCY_IN_PROGRESS`.
2. **User checks.** User exists, is active, email verified, role `passenger` or higher.
3. **Hold-slot check.** Atomically claim the single active hold:
   ```text
   update users
   set activeHoldBookingId = newBookingId,
       activeHoldExpiresAt = paymentGraceUntil
   where _id = userId
     and (activeHoldBookingId = null
          or activeHoldExpiresAt <= now)
   ```
   If `modifiedCount = 0`, return `409 ACTIVE_HOLD_EXISTS`. Expired holds are reclaimable without waiting for cron.
4. **Schedule checks.** Schedule is `scheduled`; `now < boardingDepartureAt - 5 minutes`; `fromSeq < toSeq`; both stops exist on the schedule's route snapshot. `boardingDepartureAt = schedule.departureAt + routeSnapshot.stops[fromSeq].offsetMinutes`.
5. **Fare snapshot.** `farePerPassengerMinor = schedule.routeSnapshot.fareMinor`; `totalMinor = fare × passengerCount`. No tax, no fee.
6. **Seat allocation.** For auto-assign, select candidate seats and conditionally push allocations. For specific selection, validate the requested seats and conditionally push. Sort seat IDs before updating to reduce write conflicts.
7. **Insert booking.** Status `pending_payment`; PNR generated; journey and fare snapshotted.
8. **Commit.** Any failed seat update aborts the whole transaction.

### 7.2 Conditional seat update

For each seat:

```js
db.seats.updateOne(
  {
    _id: seatId,
    scheduleId,
    allocations: {
      $not: {
        $elemMatch: {
          status: { $in: ["held", "confirmed"] },
          fromSeq: { $lt: toSeq },
          toSeq: { $gt: fromSeq },
          $or: [
            { status: "confirmed" },
            { paymentGraceUntil: { $gt: now } }
          ]
        }
      }
    }
  },
  { $push: { allocations: allocation } }
)
```

If `matchedCount === 0`, the seat is no longer available. Abort and retry the whole allocation with fresh candidates (max 3 attempts) or return `409 SEAT_UNAVAILABLE`.

### 7.3 Auto-assign strategy

- Prefer seats in the same coach, then adjacent seat numbers.
- Optional berth/position preference (window/aisle) is applied only when the seat map defines positions.
- Never split a booking across coaches unless fewer than `passengerCount` seats remain in any single coach.
- Do not guarantee adjacency; the UI must say so.

### 7.4 Specific seat selection

- The client sends seat IDs from `GET /trips/{scheduleId}/seat-map`.
- The server re-validates that every seat belongs to the schedule and is free for the requested segment.
- Duplicate seat IDs are rejected.
- If any seat fails, the whole booking fails; no partial hold.

### 7.5 Transaction settings

- `readConcern: "snapshot"`, `writeConcern: { w: "majority" }`.
- Retry on `TransientTransactionError` and `WriteConflict` with exponential backoff (50 ms, 100 ms, 200 ms; max 3).
- Keep transactions short: no provider calls inside a transaction.

---

## 8. Holds, expiry, and late payments

| Moment | Value |
|---|---|
| Booking created | `holdExpiresAt = now + 10 min` |
| Grace end | `paymentGraceUntil = min(holdExpiresAt + 2 min, boardingDepartureAt)` |
| Seat blocks until | `paymentGraceUntil` |
| Cron cleanup | Marks `pending_payment` bookings `expired` after grace |

Rules:

- A payment is accepted only if `now < paymentGraceUntil` **and** the booking's allocations are still `held`.
- If payment succeeds after the grace boundary, or after the seats were reallocated, the booking is **not** confirmed. The payment is marked `flagged` for manual resolution (no automatic refund in MVP).
- A late payment never "steals" a seat from a newer booking.
- The cron job is idempotent: it only transitions `pending_payment → expired` and pulls matching allocations.

### 8.1 Lazy expiry

Correctness does not depend on cron frequency:

- Availability queries ignore holds past `paymentGraceUntil`.
- Booking creation can reclaim an expired active-hold slot.
- Payment confirmation re-checks the grace boundary and allocation state.

The cron job exists to keep documents tidy and to send any pending notifications.

---

## 9. Payments with SSLCOMMERZ

### 9A. Complete payment and confirmation workflow

```mermaid
sequenceDiagram
    participant U as Passenger
    participant W as Next.js
    participant A as Express API
    participant D as MongoDB
    participant P as SSLCOMMERZ
    U->>W: Pay now
    W->>A: POST payment-session + idempotency
    A->>D: Re-read owner, status, grace, and existing session
    A->>D: Persist initiated payment with tran_id and server total
    A->>P: Initiate hosted checkout
    P-->>A: Gateway URL
    A->>D: Store gateway result
    A-->>W: gatewayUrl
    W->>P: Redirect hosted checkout
    P-->>U: success/fail/cancel redirect
    P->>A: Server-side IPN
    A->>P: Authoritative validation by val_id
    P-->>A: validation result
    A->>D: Dedupe event and confirmation transaction
    alt Valid, within grace, allocations held
        D-->>A: confirmed booking and allocations
        A->>D: Outbox confirmation email
    else Cancelled/expired/late/reallocated/mismatch
        D-->>A: payment flagged or failed
    end
    W->>A: Poll booking
    A->>D: Read booking/payment state
    A-->>W: confirmed/pending/expired/flagged
```

Browser success/fail/cancel redirects never change state. SSLCOMMERZ IPN or reconciliation, after authoritative provider validation, is the state-change path.

### 9.1 Session creation

```mermaid
sequenceDiagram
    participant U as Passenger
    participant A as API
    participant P as SSLCOMMERZ
    U->>A: POST /bookings/{id}/payment-session
    A->>A: Validate owner, pending_payment, cutoff, grace
    A->>P: POST /gwprocess/v4/api.php (init)
    P-->>A: GatewayPageURL + sessionkey
    A->>A: Persist payment (initiated, tran_id, amount)
    A-->>U: { gatewayUrl, paymentId }
    U->>P: Redirect to hosted checkout
```

- `tran_id` is unique per attempt: `RTBS-{bookingId}-{shortRandom}`.
- The amount sent to SSLCOMMERZ is the server-side `totalMinor / 100` formatted as BDT.
- The browser never supplies an amount.
- Reusing an existing unexpired session is allowed and returns the same `gatewayUrl`.

### 9.2 IPN processing

SSLCOMMERZ posts form-encoded data to the IPN URL. The API:

1. Acknowledges quickly after validation; responds `200 OK` with a short body.
2. Deduplicates on `tran_id` + `val_id` + status.
3. Calls the SSLCOMMERZ validation API with `val_id`.
4. Verifies `tran_id`, `amount`, `currency = BDT`, and status against the stored payment.
5. Processes confirmation in a transaction.
6. Stores the raw event (redacted) for audit.

**No signature is trusted on its own.** The validation API is authoritative.

### 9.3 Confirmation transaction

1. Load payment by `tran_id`. If already `succeeded`, return idempotently.
2. Load booking. If `cancelled` or `expired`, mark payment `flagged` and audit.
3. Check `now < paymentGraceUntil` and booking status `pending_payment`.
4. Update every allocation for this booking from `held` to `confirmed`; if the count differs from `passengerCount`, flag the payment.
5. Set booking `confirmed`, `confirmedAt`.
6. Set payment `succeeded`, `paidAt`, `providerPaymentId`.
7. Clear `users.activeHoldBookingId` if it matches.
8. Insert confirmation email into `email_outbox`.
9. Insert audit record.

If any step fails, the transaction aborts and the IPN is retried by the provider or by reconciliation.

### 9.4 Failure and duplicate handling

| Case | Behaviour |
|---|---|
| Failed/cancelled checkout | Payment `failed`/`cancelled`; booking stays `pending_payment` until expiry |
| Duplicate IPN | Idempotent; no second confirmation |
| Duplicate successful payment for one booking | Second payment `flagged`; admin resolves offline |
| Paid after expiry/reallocation | Payment `flagged`; booking stays `expired` |
| Amount/currency mismatch | Payment `flagged`; booking not confirmed; security alert |
| Unknown `tran_id` | Store event as `orphan`; alert admin |

There is **no refund API call** in the MVP.

### 9.5 Reconciliation

A cron endpoint queries payments that are `initiated`/`pending` and older than 10 minutes, calls the SSLCOMMERZ validation/query API where available, and:

- confirms a successful payment that missed its IPN, if still within grace and seats are held;
- marks a failed payment `failed`;
- flags anything ambiguous for admin review.

---

## 10. Background work without a worker

All asynchronous work is persisted in MongoDB and executed by short cron-invoked endpoints.

| Cron endpoint | Suggested schedule | Work |
|---|---|---|
| `GET /api/v1/internal/cron/expire-holds` | Every 1–5 min (plan permitting) | Expire stale pending bookings; release allocations; clear hold slots |
| `GET /api/v1/internal/cron/send-emails` | Every 1 min | Send due outbox emails in batches of 25 |
| `GET /api/v1/internal/cron/reconcile-payments` | Every 15 min | Reconcile pending payments |
| `GET /api/v1/internal/cron/process-schedule-cancellations` | Every 5 min | Cancel affected bookings in batches |
| `GET /api/v1/internal/cron/complete-schedules` | Hourly | Mark past schedules `completed` (informational) |

Rules:

- All cron endpoints require `Authorization: Bearer ${CRON_SECRET}`.
- Each run processes a bounded batch (e.g., 50 bookings, 25 emails) to stay under the function timeout.
- Every job is idempotent and uses a lease (`lockedUntil`, `lockedBy`) so overlapping runs do not duplicate work.
- If Vercel Cron runs infrequently (e.g., Hobby plan), correctness still holds because expiry is lazy. Only cleanup and email delivery are delayed.

### 10.1 Outbox

`email_outbox` and `job_outbox` documents are inserted in the same transaction as the state change. A cron endpoint claims due jobs with `findOneAndUpdate` (`status: pending`, `nextAttemptAt <= now`) and marks them `sent`/`failed`. Failed jobs retry with exponential backoff up to 5 attempts, then require admin attention.

---

## 11. Search and availability

### 11.1 Trip search

`GET /trips/search?from={stationCode}&to={stationCode}&date=YYYY-MM-DD&passengers=N`

1. Resolve station codes to IDs.
2. Find `scheduled` schedules whose route snapshot contains both stops in order and whose local service date matches.
3. For each schedule, count seats with no blocking allocation for `[fromSeq, toSeq)`.
4. Return trips with `availableSeats`, `farePerPassengerMinor`, times, duration, and train metadata.

For the pilot (≤50 schedules/day), per-schedule counts are acceptable. If search latency grows, add a cached availability counter per schedule/segment, maintained in the same booking transaction.

### 11.2 Seat map

`GET /trips/{scheduleId}/seat-map?from=&to=`

Returns coach layout and, for each seat, `available: true|false` for the requested segment. It never exposes passenger identities or booking IDs.

---

## 12. Failure modes and degradation

| Failure | Impact | Mitigation |
|---|---|---|
| MongoDB primary failover | Brief write errors | Atlas retryable writes; API returns `503` with `Retry-After`; client retries |
| Atlas unavailable | No bookings/search | Health check, status page, read-only cached search if added later |
| SSLCOMMERZ init timeout | No checkout | Retry once; return `502 PAYMENT_PROVIDER_UNAVAILABLE`; booking remains held until expiry |
| IPN delayed/lost | Booking stuck pending | Reconciliation cron validates by `tran_id`/`val_id` |
| Cron not running | Stale pending bookings | Lazy expiry keeps availability correct; cleanup catches up later |
| Email provider down | No confirmation email | Outbox retries; booking still confirmed; resend from admin |
| Redis unavailable | Rate limits degrade | Fail closed for auth/payment endpoints; log and alert |
| Duplicate booking request | Double hold | Idempotency key + one-active-hold constraint |
| Clock skew | Wrong hold boundary | Single server time source; small safety margin in tests |

---

## 13. Scaling path (post-MVP)

| Bottleneck | First step | Later step |
|---|---|---|
| Search latency | Cache availability per schedule/segment | Read replica + precomputed counters |
| Booking write contention | Retry with jitter; spread seat selection | Shard by schedule or use per-coach counters |
| Email volume | Batch size + provider rate limits | Dedicated queue |
| Reports | Pre-aggregated daily collections | Analytics warehouse |
| Function duration | Smaller batches | Move long jobs to a container worker |

No schema change is required to add a worker later; the outbox and leases already model durable jobs.

---

## 14. Observability

- **Logs:** structured JSON (pino) with `requestId`, `userId` (hashed where appropriate), `route`, `status`, `latencyMs`. Never log passwords, tokens, full PII, or raw card data.
- **Errors:** Sentry with release tags; PII scrubbing enabled.
- **Metrics (log-derived for MVP):** bookings created, payments succeeded/failed/flagged, holds expired, emails sent/failed, search latency, booking latency.
- **Alerts:** payment flagged, IPN validation failure spike, cron failure, Atlas connection errors, 5xx rate.
- **Health:** `GET /health` checks process and a lightweight MongoDB ping.

## 14A. Documentation consistency and unresolved implementation notes

The detailed system and role flows remain consistent with the approved Revision 2 decisions. The following items are unresolved implementation details recorded in [Architecture Review](ARCHITECTURE-REVIEW.md), not assumptions to be resolved in this UX/architecture pass:

- Route draft/published lifecycle and versioning.
- Atomic idempotency key reservation.
- Payment-record ordering before provider initialization.
- Exact provider-session reuse rule.
- Staff refresh absolute lifetime.
- Flagged-payment resolution fields.
- Coach-template mutation constraints for future schedules.

Until these are resolved and approved, diagrams describe intended behavior at the approved conceptual level and do not authorize implementation decisions.

---

## 15. Architecture decisions

| ID | Decision | Alternatives rejected | Consequence |
|---|---|---|---|
| ADR-001 | Modular monolith: one Express API + one Next.js app | Microservices | Simpler ops; enforce module boundaries in review |
| ADR-002 | Per-seat documents with embedded allocations | Seat-row counters, Redis locks | Exact segment correctness; small transactions |
| ADR-003 | MongoDB transactions on Atlas replica set | Application-level locks | Strong consistency; requires replica set |
| ADR-004 | Lazy hold expiry + cron cleanup | TTL index on seats | Correct even when cron is late |
| ADR-005 | Transactional outbox + cron | Kafka/RabbitMQ/BullMQ | Fewer moving parts; seconds-level latency |
| ADR-006 | Hosted SSLCOMMERZ checkout | Custom card form | No card data; simpler PCI scope |
| ADR-007 | One flat fare per route | Distance/segment pricing | Matches locked product scope |
| ADR-008 | No refunds in MVP | Automatic refunds | Cancellation is simple; duplicate payments need manual handling |
| ADR-009 | Next.js + Express monorepo | Single Next.js full-stack | Clear API boundary; independent deploys |
| ADR-010 | Owner-only PNR lookup | Public PNR lookup | Prevents enumeration and PII leaks |

---

## 16. Deferred architectural decisions

| ID | Question | Default if deferred |
|---|---|---|
| D-19 | Staff MFA | Not in MVP; add TOTP next |
| D-20 | Refund engine | Not in MVP |
| D-21 | SMS/WhatsApp | Email only |
| D-22 | Waitlist/quotas | General pool only |
| D-23 | Multi-leg/round-trip | Separate bookings only |
| D-24 | Multi-operator marketplace | Single operator |
| D-25 | PDF/QR ticket | HTML ticket + PNR |
| D-26 | Seat position preference | Optional, best-effort |
| D-27 | Additional payment providers | SSLCOMMERZ only |
| D-28 | Email provider | Provider selection is deferred; use an isolated adapter |
| D-29 | Dedicated worker | Cron endpoints |
| D-30 | Legal/tax review | Required before launch |

---

*End of Architecture. Revision 2 reflects the locked MVP. No application code has been written.*
