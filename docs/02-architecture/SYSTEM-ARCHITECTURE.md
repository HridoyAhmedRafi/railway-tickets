# System Architecture

> **Project:** Railway Ticket Booking System (RTBS) - Bangladesh MVP
> **Status:** Architecture design - approval required
> **Related:** [Project Reference](../00-governance/PROJECT_REFERENCE.md) · [PRD](../00-governance/PRD.md) · [Architecture](ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [Architecture Review](ARCHITECTURE-REVIEW.md)

---

## 1. Architecture overview

RTBS is a modular monolith deployed as two Vercel applications:

- A Next.js App Router frontend for passengers and staff.
- An Express.js API deployed as a Vercel serverless function.

MongoDB Atlas with a replica set is the system of record. SSLCOMMERZ provides hosted checkout. Email delivery uses an adapter selected later from the provider-neutral requirements. Vercel Cron invokes bounded, idempotent jobs. Upstash Redis provides distributed rate limiting.

The architecture has two critical correctness invariants:

1. A seat cannot have two blocking allocations for overlapping journey segments.
2. A booking cannot be confirmed without an independently validated successful payment.

The design also preserves the following locked constraints:

- Bangladesh / BDT / poisha integers / no VAT or service fee.
- 1-4 passengers per booking.
- 10-minute hold plus up to 2-minute grace.
- 5-minute booking cutoff before boarding-station departure.
- One active hold per user.
- Segment-aware availability using `[fromSeq, toSeq)`.
- SSLCOMMERZ-only payments and no refund engine.
- Passenger cancellation does not return money.
- Email-only notifications.
- One railway operator with passenger, train_operator, and admin roles.

---

## 2. Technology decisions

| Area | Decision | Reason |
|---|---|---|
| Frontend | Next.js App Router, TypeScript | Approved hosting and route model; server and client UI composition |
| API | Node.js, Express.js, JavaScript | Approved modular serverless API |
| Contracts | Zod and shared JavaScript/JSON contracts | Runtime validation and shared API contracts |
| Database | MongoDB Atlas replica set | Transaction support, document model, approved system of record |
| Authentication | Better Auth with MongoDB adapter | Centralized credentials, verification, password reset, and session lifecycle |
| Payments | SSLCOMMERZ hosted checkout | Approved provider; keeps card data outside RTBS |
| Email | Provider-neutral adapter | No provider is fixed yet; email delivery remains isolated behind an adapter |
| Background work | MongoDB outbox plus Vercel Cron | No dedicated queue or worker for MVP scale |
| Rate limiting | Upstash Redis | Serverless-safe counters; fail closed for auth/payment |
| Observability | Structured logs, Sentry, health endpoint | Approved MVP operations and diagnostics |

Microservices, message brokers, event sourcing, dedicated workers, Redis as an inventory lock, and multiple payment providers are not justified at the approved pilot scale.

---

## 3. High-level system architecture

```mermaid
flowchart LR
    subgraph Users["Users"]
        P[Passenger browser]
        OP[Train Operator browser]
        AD[Admin browser]
    end

    subgraph Frontend["Next.js on Vercel"]
        UI[Passenger and staff UI]
        ROUTES[App Router routing]
        STATE[Browser session and UI state]
        CLIENT[Typed API client]
    end

    subgraph Backend["Express.js API on Vercel"]
        EDGE[Request ID / validation / auth / RBAC / rate limit]
        subgraph Modules["Business modules"]
            ID[Identity]
            CAT[Catalog]
            SCHED[Scheduling]
            SEARCH[Search]
            BOOK[Booking]
            PAY[Payment]
            ADMIN[Admin and reports]
            OUT[Outbox and cron]
        end
    end

    subgraph Data["MongoDB Atlas replica set"]
        DB[(MongoDB collections)]
    end

    SSLCOMMERZ[SSLCOMMERZ hosted checkout]
    EMAILPROVIDER[Email provider adapter]
    REDIS[(Upstash Redis)]
    CRON[Vercel Cron]
    OBS[Sentry / logs]

    P --> UI
    OP --> UI
    AD --> UI
    UI --> ROUTES
    ROUTES --> STATE
    ROUTES --> CLIENT
    CLIENT -->|HTTPS /api/v1| EDGE
    EDGE --> Modules

    ID --> DB
    CAT --> DB
    SCHED --> DB
    SEARCH --> DB
    BOOK --> DB
    PAY --> DB
    ADMIN --> DB
    OUT --> DB

    EDGE --> REDIS
    PAY -->|init / validation| SSLCOMMERZ
    SSLCOMMERZ -->|IPN / redirect| EDGE
    OUT -->|transactional email| EMAILPROVIDER
    CRON -->|Bearer CRON_SECRET| EDGE
    EDGE --> OBS
    Modules --> OBS
```

### Trust boundaries

| Boundary | Trust rule |
|---|---|
| Browser / API | Browser input is untrusted; fares, availability, role, and terminal state are resolved server-side |
| API / MongoDB | MongoDB is authoritative for catalog, inventory, bookings, payments, and audit state |
| API / SSLCOMMERZ | IPN payload is untrusted until validated through the provider validation API |
| API / Vercel Cron | Cron is authenticated and still validated as an internal caller |
| API / Email provider | Email delivery is asynchronous; outbox state controls retry |
| API / Redis | Redis may be unavailable only according to route-specific failure policy |

---

## 4. Frontend architecture

### Frontend layers

| Layer | Responsibility |
|---|---|
| App Router routes | Public search, auth, passenger bookings, staff administration |
| Layout and navigation | Shared shell, role-aware navigation, session state |
| Feature components | Search, trip detail, seat map, passenger form, review, payment, ticket, staff forms and reports |
| API client | `/api/v1` transport, bearer access token, CSRF handling, typed errors |
| Shared contracts | Zod schemas and JavaScript/JSON DTOs from `packages/shared` |
| Presentation state | Loading, empty, error, offline, countdown, confirmation, and retry states |

### Frontend rules

- The frontend never imports Express models or MongoDB internals.
- The frontend never calculates an authoritative fare or seat availability.
- The frontend sends no role or server amount in a request.
- Search, seat map, and availability responses are not cached as authoritative state.
- Browser redirects from SSLCOMMERZ are informational only.
- Staff PII UI actions include `X-Audit-Reason` where the API requires it.
- The frontend uses accessible 44px controls, keyboard-capable seat buttons, modal focus management, and WCAG 2.2 AA patterns.

### Core routes

Public and passenger routes support registration, verification, login, password reset, search, trip detail, seat selection, booking, payment return, booking list/detail, ticket, and cancellation.

Staff routes support catalog, schedule, booking, user, payment, report, and audit workflows according to role and ownership.

---

## 5. Backend module architecture

```mermaid
flowchart TB
    subgraph HTTP["Express HTTP layer"]
        ROUTER[Controllers / routers]
        VALIDATE[Zod validation]
        AUTH[Access-token auth]
        RBAC[Role and ownership policy]
        ERROR[Error envelope]
        RATE[Rate limit middleware]
    end

    subgraph DOMAIN["Business service layer"]
        USER[User service]
        TOKEN[Session/token service]
        STATION[Station service]
        TRAIN[Train / coach service]
        ROUTE[Route service]
        TRIP[Schedule / trip service]
        SEAT[Seat inventory service]
        HOLD[Hold service]
        BOOKING[Booking service]
        PAYMENT[Payment service]
        CATALOG[Catalog policy]
        REPORT[Report service]
        AUDIT[Audit service]
        NOTIFY[Notification outbox service]
    end

    subgraph DATA["Data access"]
        REPO[MongoDB repositories]
        TX[MongoDB transaction helper]
        IDLE[Idempotency repository]
        OUT[Outbox repositories]
    end

    EXT[Payment / email adapters]

    ROUTER --> VALIDATE
    ROUTER --> AUTH
    AUTH --> RBAC
    RBAC --> ROUTER
    ROUTER --> DOMAIN
    DOMAIN --> REPO
    DOMAIN --> TX
    DOMAIN --> IDLE
    DOMAIN --> OUT
    DOMAIN --> AUDIT
    DOMAIN --> EXT
    REPO --> ERROR
```

### Module responsibilities

| Module | Responsibilities | May interact with |
|---|---|---|
| Identity | Users, credentials, verification, password reset, profile, role/status | Refresh-token and audit services |
| Catalog | Stations, trains, coach templates, route versions | Audit |
| Scheduling | Schedules, route snapshots, coach snapshots, seat generation, schedule cancellation | Catalog, Booking, Outbox, Audit |
| Search | Segment-aware trip search and seat-map availability | Scheduling |
| Booking | Holds, PNR, passengers, booking lifecycle, cancellation | Scheduling, Identity, Outbox, Audit |
| Payment | SSLCOMMERZ initiation, IPN/reconciliation, payment state | Booking, Outbox, Audit |
| Admin / Reports | Staff PII lookup, users, reports, audit viewer | Identity, Catalog, Scheduling, Booking, Payment |
| Outbox | Email and schedule-cancellation jobs, lease claims, retries | Email adapter |
| Shared | Zod contracts, money, PNR, segment, and error primitives | API and web |

Controller responsibilities are limited to request parsing, calling a service, and translating a result or error. Controllers do not implement business rules or access MongoDB directly. Services own business decisions and invoke repositories or transaction helpers.

---

## 6. Database and data-access architecture

### Database interaction diagram

```mermaid
flowchart LR
    subgraph API["Express modules"]
        ID[Identity]
        CAT[Catalog]
        SEA[Search]
        BOK[Booking]
        PMT[Payment]
        ADM[Admin]
        JOB[Outbox / cron]
    end

    subgraph Mongo["MongoDB Atlas"]
        USERS[(users)]
        TOKENS[(Better Auth identity records)]
        STATIONS[(stations)]
        TRAINS[(trains)]
        ROUTES[(routes)]
        SCHEDULES[(schedules)]
        SEATS[(seats)]
        BOOKINGS[(bookings)]
        PAYMENTS[(payments\npayment_events)]
        OPERATIONS[(idempotency_keys\ne-mail_outbox\njob_outbox)]
        AUDIT[(audit_logs)]
        SETTINGS[(app_settings)]
    end

    ID --> USERS
    ID --> TOKENS
    CAT --> STATIONS
    CAT --> TRAINS
    CAT --> ROUTES
    SEA --> SCHEDULES
    SEA --> SEATS
    BOK --> USERS
    BOK --> SCHEDULES
    BOK --> SEATS
    BOK --> BOOKINGS
    BOK --> OPERATIONS
    PMT --> PAYMENTS
    PMT --> BOOKINGS
    PMT --> SEATS
    PMT --> USERS
    PMT --> OPERATIONS
    ADM --> USERS
    ADM --> BOOKINGS
    ADM --> PAYMENTS
    ADM --> AUDIT
    ADM --> SETTINGS
    JOB --> OPERATIONS
    JOB --> BOOKINGS
    JOB --> SEATS
    JOB --> AUDIT
```

### Collection groups

| Group | Collections |
|---|---|
| Identity | RTBS `users` plus Better Auth-managed account/session/verification records |
| Catalog | `stations`, `trains`, `routes`, `schedules` |
| Inventory | `seats` |
| Sales | `bookings`, `payments`, `payment_events` |
| Operations | `idempotency_keys`, `email_outbox`, `job_outbox`, `app_settings` |
| Governance | `audit_logs` |

The database design uses embedded passenger and allocation data where they belong to a single aggregate, and separate collections for replay, retry, token, payment, audit, and financial evidence.

### Relationships

- A train has a coach template and may own published routes and schedules.
- A route has ordered route stops and belongs to a train.
- A schedule snapshots route and coach state for a train on one service date.
- Each schedule has one seat document per physical seat.
- A booking belongs to a user and schedule and owns 1-4 passenger records.
- A payment belongs to a booking and a user.
- A seat contains booking allocations for multiple segments.

MongoDB relationships use ObjectIds and do not rely on SQL-style joins. Cross-collection consistency is enforced through transactions and invariant checks.

### Transaction boundaries

| Operation | Transaction scope |
|---|---|
| Booking creation | user hold slot, schedule re-read, conditional seat writes, booking insert, idempotency completion, audit |
| Payment confirmation | payment, booking, held allocations, user hold slot, outbox, payment event, audit |
| Passenger/staff cancellation | booking, matching allocations, user hold slot, cancellation email, audit |
| Hold expiration | pending booking, matching allocations, user hold slot, audit |
| Schedule cancellation | cancel schedule and insert job outbox in one request transaction; cancel bookings in bounded cron batches |

Provider calls and email-provider calls remain outside MongoDB transactions.

---

## 7. Authentication and authorization

### Authentication and authorization flow

```mermaid
sequenceDiagram
    participant U as Browser
    participant W as Next.js
    participant A as Express API + Better Auth
    participant D as MongoDB
    participant R as Redis

    U->>W: Login or protected action
    W->>A: HTTPS request
    A->>R: Apply IP/account route limit
    alt Login
        A->>D: Better Auth verifies the user and credential
        D-->>A: Role, status, email verification
        A->>D: Better Auth creates or rotates the authenticated session
        A-->>W: Better Auth secure session and approved access credential
    else Protected API
        A->>A: Better Auth verifies the session or bearer credential
        A->>D: Re-read role/status and resource ownership
        alt Authorized
            A-->>W: Resource or mutation result
        else Forbidden/not visible
            A-->>W: 403 or 404
        end
    end

    U->>W: Refresh or logout
    W->>A: HttpOnly cookie + CSRF token + Origin
    A->>D: Better Auth rotates or revokes the session
    alt Reuse or invalidated session
        D-->>A: Revoke the session family or invalidate the session
        A-->>W: 401
    end
```

### Session model

- Better Auth handles password hashing and 8-128 character passenger password rules plus the approved blocklist.
- Staff passwords require 12-128 characters and the same blocklist.
- Better Auth session configuration must implement the approved passenger/staff expiry contract.
- Passenger refresh/session lifetime may not exceed 30 days.
- Staff refresh sessions are capped at an 8-hour absolute lifetime.
- Session reuse or invalidation behavior must revoke the affected session family according to Better Auth configuration.
- Password reset revokes all sessions.
- Role promotion to staff requires password reset and revokes existing sessions.
- Suspended users cannot refresh or book.

### Authorization matrix

| Resource | Passenger | Train Operator | Admin |
|---|---|---|---|
| Own profile/bookings | Read/write/cancel | Read/write/cancel | Read/write/cancel |
| Stations | Read | Read | Full |
| Trains/routes/schedules | Read as public | Own trains | Full |
| Any PNR/booking | No | Own trains, audited | All, audited |
| Users/roles | No | No | Full |
| Sales/occupancy | No | Own trains | Full |
| Flagged payments | No | No | Full |
| Audit logs | No | No | Full |

Sensitive staff PII and mutations require role, ownership, and audit reason checks.

---

## 8. Critical booking workflow

### Booking and payment sequence

```mermaid
sequenceDiagram
    participant U as Passenger
    participant W as Next.js
    participant A as Express API
    participant D as MongoDB
    participant P as SSLCOMMERZ
    participant E as Email provider

    U->>W: Search origin/destination/date/passengers
    W->>A: GET /trips/search
    A->>D: Resolve stations and scheduled segments
    D-->>A: Schedules and live segment availability
    A-->>W: Trip results

    U->>W: Select trip and seats
    W->>A: GET trip seat map
    A->>D: Read schedule and seat allocations
    D-->>A: Seat availability for segment
    A-->>W: Coach seat map

    U->>W: Submit passenger details
    W->>A: POST /bookings + Idempotency-Key
    A->>D: Reserve idempotency key and start transaction
    A->>D: Re-check user, cutoff, schedule, hold slot
    A->>D: Conditionally allocate 1-4 seats
    D-->>A: Commit pending_payment booking
    A-->>W: PNR, hold deadlines, server fare total

    U->>W: Pay now
    W->>A: POST payment-session
    A->>D: Re-check owner/status/grace and persist initiated payment
    A->>P: Initiate hosted checkout
    P-->>A: Gateway URL
    A-->>W: gatewayUrl
    W->>P: Hosted checkout
    P-->>U: Browser redirect

    P->>A: IPN
    A->>P: Validate val_id and transaction evidence
    P-->>A: Authoritative result
    A->>D: Dedupe event and confirm transaction
    alt Valid and within grace
        D-->>A: held allocations become confirmed
        D-->>A: booking confirmed; hold slot cleared
        D-->>A: confirmation email queued
        A->>E: Cron sends queued email
    else Late, cancelled, expired, mismatch, duplicate
        D-->>A: payment failed or flagged
    end

    W->>A: Poll booking
    A->>D: Read terminal or pending state
    A-->>W: confirmed/pending/expired/flagged
```

### Segment availability

A seat blocks a requested segment only when:

```text
allocation.status = confirmed
OR (allocation.status = held AND allocation.paymentGraceUntil > serverNow)
AND
allocation.fromSeq < requested.toSeq
AND requested.fromSeq < allocation.toSeq
```

Adjacent segments do not overlap. A seat is accepted only after the server finds no blocking allocation for the requested overlap.

### Booking concurrency

The booking service:

1. Re-reads the user hold slot and schedule.
2. Sorts seat IDs to reduce write conflicts.
3. Updates each candidate seat with a conditional overlap predicate.
4. Aborts the full transaction if any seat update misses.
5. Retries only transient MongoDB transaction/write-conflict errors.
6. Returns a conflict if the seat or hold is no longer available.

The same idempotency key and request body must replay the original response. Concurrent reuse returns `IDEMPOTENCY_IN_PROGRESS`.

### Hold expiration

Correctness never depends on cron:

- Availability ignores holds at `paymentGraceUntil`.
- Booking can reclaim an expired hold slot.
- Payment confirmation re-checks grace and allocation state.
- The cron marks stale pending bookings expired and releases allocations.

### Cancellation

Passenger cancellation is a transaction that sets the booking cancelled, releases allocations, clears a matching user hold slot, queues cancellation email, and writes audit state.

The cancellation response contains `refund: null` and no provider refund operation is used.

Schedule cancellation is request-transactional and batch-fanned out through `job_outbox`.

---

## 9. Payment and refund architecture

### Payment state data flow

```mermaid
stateDiagram-v2
    [*] --> pending_payment: Booking created
    pending_payment --> confirmed: Valid IPN/reconciliation before grace
    pending_payment --> expired: Grace elapsed
    pending_payment --> cancelled: Owner/staff/system cancellation
    confirmed --> cancelled: Cancellation before departure

    [*] --> initiated: Payment session created
    initiated --> pending: Provider reports pending
    initiated --> failed: Provider reports failed
    pending --> succeeded: Validated success
    pending --> failed: Validated failure
    pending --> cancelled: Validated cancellation
    pending --> flagged: Late, mismatch, duplicate, or invalid booking state
    succeeded --> flagged: Second success or invalid terminal race
```

Browser redirects never mutate state. Every state-change path uses provider validation or reconciliation and an idempotent MongoDB transaction.

No refund collection, refund job, provider refund call, or refund status exists in the MVP. A duplicate or erroneous successful payment is flagged for offline admin resolution.

---

## 10. Notifications

The notification module writes email jobs into `email_outbox` in the same business transaction where practical.

Supported types:

- Email verification.
- Password reset.
- Booking confirmation.
- Booking cancellation.
- Schedule cancellation.
- Payment-flagged admin alert.

Jobs use status, attempt count, next attempt time, lease fields, and exponential retry. Provider delivery is not accepted as business confirmation.

---

## 11. Deployment architecture

```mermaid
flowchart TB
    subgraph Vercel["Vercel"]
        EDGE[HTTPS / DNS / TLS]
        WEB[Next.js project]
        API[Express serverless function]
        JOBS[Vercel Cron]
    end

    subgraph Atlas["MongoDB Atlas"]
        PRIMARY[(Replica-set primary)]
        SECONDARY[(Replica-set secondary)]
    end

    subgraph External["External SaaS"]
        SSL[SSLCOMMERZ]
        MAIL[Email provider adapter]
        RED[(Upstash Redis)]
        SENTRY[Sentry]
    end

    USERS[Passenger / staff browsers] --> EDGE
    EDGE --> WEB
    WEB -->|API origin| API
    API -->|retryable writes / majority transactions| PRIMARY
    PRIMARY <-->|replication| SECONDARY
    API --> RED
    API --> SSL
    SSL -->|IPN| API
    API --> MAIL
    JOBS -->|CRON_SECRET| API
    API --> SENTRY
```

The web and API projects deploy independently from one monorepo. Secrets remain in Vercel environment variables and are never exposed through `NEXT_PUBLIC_*`.

The API reuses a module-level MongoDB client across serverless invocations. Transactions, outbox batches, and reconciliation batches remain short enough for the configured function timeout.

---

## 12. Security architecture

Security controls include:

- Better Auth password and session primitives.
- Better Auth secure cookies and, if enabled, short-lived bearer/JWT access credentials.
- CSRF and Origin checks for Better Auth cookie refresh/logout routes.
- Role and object-ownership authorization.
- Staff audit reason requirements for PII and sensitive actions.
- Zod validation at HTTP boundaries and allowlisted database fields.
- No card, PAN, CVV, wallet credential, or bank credential storage.
- Server-side fare and total calculation.
- Provider validation API for every payment confirmation.
- Unique PNR, payment transaction, and payment-event indexes.
- PII redaction in logs and Sentry.
- HSTS, CSP, CORS allowlist, and secure cookie settings.
- Rate limits for auth, booking, PNR lookup, payment, IPN, and admin routes.
- Append-only audit logs with a 1-year retention policy.

Upstash Redis failure is fail closed for auth and payment routes. Search may degrade only according to the approved fallback policy.

---

## 13. Reliability and error recovery

| Failure | Recovery |
|---|---|
| MongoDB primary failover | Retryable writes and bounded transaction retry; client reuses idempotency key |
| MongoDB outage | API health reports unavailable; writes stop; pending payments reconcile after recovery |
| Seat conflict | Transaction abort or conflict; no partial seat allocation |
| Duplicate booking request | Idempotency key replay or in-progress response |
| SSLCOMMERZ init timeout | Payment remains in initiated state; API returns 502 and hold remains active |
| IPN lost or delayed | Reconciliation validates pending payments by transaction ID |
| Duplicate IPN | Event dedupe plus terminal payment state |
| Provider mismatch | Payment flagged; booking remains unconfirmed |
| Cron not running | Lazy expiry keeps inventory correct; cron catches up cleanup |
| Email provider failure | Outbox retries; booking confirmation remains authoritative |
| Schedule cancellation fan-out interrupted | Job remains pending and the next run resumes by booking |

All async work uses bounded batches and leases so overlapping cron invocations cannot duplicate work.

---

## 14. Scalability considerations

The pilot target is approximately 500 concurrent users and 20 booking attempts per minute. The first implementation should:

- Reuse MongoDB clients.
- Use one compound write for each bounded set of seats.
- Keep transactions short and avoid provider calls inside them.
- Index all live search, hold, payment, outbox, and audit paths.
- Process cron work in small batches.
- Batch confirmation emails and schedule cancellations.
- Use live per-seat reads until measured load proves a counter/cache is needed.

If search latency or write contention grows:

- First optimize indexes and schedule/segment query shape.
- Add measured availability counters only if the per-seat model becomes a bottleneck.
- Keep per-seat conditional writes as the authoritative concurrency control.
- Move only long-running fan-out to a dedicated worker after measured MVP need.

No schema split or microservice is justified before these measured bottlenecks.

---

## 15. Architecture decisions

| ID | Decision | Reason |
|---|---|---|
| SA-001 | Next.js and Express remain separate projects in one monorepo | Approved hosting, clear API boundary, independent deployment |
| SA-002 | Use one modular monolith Express API | Avoid distributed systems and distributed transactions at pilot scale |
| SA-003 | Use MongoDB replicas and transactions | Strong booking/payment/cancellation consistency |
| SA-004 | Embed segment allocations in seat documents | One concurrency boundary for overlapping journey segments |
| SA-005 | Keep hold correctness independent of cron | Lazy expiry is the authoritative grace behavior |
| SA-006 | Use transactional outbox for emails and schedule cancellation | Durable, bounded serverless work without a queue |
| SA-007 | Use hosted SSLCOMMERZ checkout | No card data enters RTBS |
| SA-008 | Validate IPN server-side; redirect never changes state | Prevent spoofed browser redirects from confirming payment |
| SA-009 | No refund engine or refund API | Matches D-03/D-20 |
| SA-010 | Use PNR and seat snapshots as booking history | PNR remains unique forever; trip details remain stable |

---

## 16. Unresolved implementation decisions

The following remain recorded as unresolved in [Architecture Review](ARCHITECTURE-REVIEW.md) and are not invented here:

1. Route draft/published lifecycle and version numbering.
2. Atomic booking idempotency key reservation details.
3. Whether provider initialization failure persists as initiated or failed.
4. Exact payment-session reuse and provider-attempt rules.
5. Staff refresh absolute-expiry representation.
6. Flagged-payment resolution fields and semantics.
7. Coach-template mutations for trains with future schedules.
8. Final cron batch sizes and runtime durations.
9. Trusted client-IP handling.

These details require approval before implementation.

---

## 17. Completeness and consistency review

This architecture is consistent with the Revision 2 requirements:

- It preserves all D-01 through D-18 locked decisions.
- It uses integer poisha and server-calculated totals.
- It preserves the `[fromSeq, toSeq)` overlap model.
- It treats SSLCOMMERZ validation as authoritative.
- It has no refund collection or provider refund call.
- It keeps staff PII and cancellation actions scoped and audited.
- It uses MongoDB transactions and lazy hold expiry.
- It uses only Next.js, Express, MongoDB, SSLCOMMERZ, the provider-neutral email adapter, Redis rate limiting, Vercel Cron, and observability services.

**No implementation should begin until the unresolved implementation decisions and this architecture are approved.**
