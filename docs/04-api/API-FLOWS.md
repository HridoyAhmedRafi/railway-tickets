# RTBS Critical API Flows

## 1. Search and availability

1. `GET /trips/search` receives station codes, date, and passenger count.
2. The API resolves station IDs and route stops from MongoDB.
3. It computes the requested `[fromSeq, toSeq)` and boarding/destination UTC times.
4. It scans scheduled trips and counts seats whose blocking allocations do not overlap.
5. It returns live data with `Cache-Control: no-store`.
6. The frontend never calculates or caches availability as authoritative.

The cutoff is applied per segment: a trip is omitted or becomes unavailable if the boarding departure is within 5 minutes.

## 2. Create booking and hold

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express API
    participant D as MongoDB transaction
    participant U as Better Auth user

    C->>A: POST /bookings + Idempotency-Key
    A->>A: Zod validate + authenticate
    A->>D: Recheck user, schedule, cutoff, fare
    D->>D: Recheck active hold
    D->>D: Conditional seat overlap checks
    D->>U: Set activeHoldBookingId/ExpiresAt
    D->>D: Insert booking, seats, idempotency key
    D-->>A: Booking/PNR/seat snapshot
    A-->>C: 201 pending_payment
```

Server-side invariants:

- The schedule must be `scheduled`.
- The route segment must exist.
- The boarding departure must be more than 5 minutes away.
- The user must be verified and must not have an active hold.
- Passenger count is 1–4.
- Fare, passenger count, and total are calculated by the API.
- The selected seat set must be unique and match passenger count.
- Conditional seat updates and booking/user writes use one MongoDB transaction.
- The transaction may retry a transient error, but must replay the complete state machine.

Idempotency:

1. A previously completed identical key returns the original `201` response.
2. The same key with a different body returns `409 IDEMPOTENCY_KEY_REUSED`.
3. A concurrent replay returns `409 IDEMPOTENCY_IN_PROGRESS`.
4. Keys expire after 24 hours.

## 3. Seat overlap

For allocation `a` and requested segment `b`, overlap is:

```text
a.fromSeq < b.toSeq && b.fromSeq < a.toSeq
```

Blocking allocations are:

- `confirmed`, regardless of departure or hold expiry
- `held` while `paymentGraceUntil > serverNow`

Adjacent segments do not overlap. The API never assumes that an availability response remains valid; it repeats conditional checks while creating the booking.

## 4. Payment-session flow

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express API
    participant D as MongoDB
    participant P as SSLCOMMERZ

    C->>A: POST /bookings/{id}/payment-session
    A->>D: Recheck owner/status/grace
    alt Existing unexpired session
        D-->>A: Existing payment/gateway URL
    else New session
        A->>P: Initiate exact server-side amount
        P-->>A: gatewayUrl + provider fields
        A->>D: Insert payment initiated
    end
    A-->>C: gatewayUrl/expiresAt
```

- Provider calls are outside MongoDB transactions.
- `tranId` is unique per payment attempt.
- `Idempotency-Key` governs API replay and provider-session reuse.
- Browser redirect URLs contain no state-changing authority.
- A failed or abandoned provider session leaves the booking pending until grace expiry.

## 5. IPN confirmation flow

```mermaid
sequenceDiagram
    participant P as SSLCOMMERZ
    participant A as Express API
    participant D as MongoDB

    P->>A: POST IPN form
    A->>A: Deduplicate eventKey
    A->>P: Server-side validation API
    P-->>A: VALID/Invalid result
    A->>D: Transaction
    D->>D: Verify tranId, amount, currency
    D->>D: Confirm or flag payment
    D->>D: Confirm booking/allocations or leave state
    D-->>A: Result
    A-->>P: 200 OK
```

The IPN handler:

1. Stores redacted replay evidence.
2. Calls SSLCOMMERZ validation.
3. Rejects malformed or mismatched evidence.
4. Confirms only a pending booking, held allocation set, and server time before `paymentGraceUntil`.
5. Flags second successes, late successes, cancelled/expired successes, amount mismatches, currency mismatches, and seat-reallocation mismatches.

Browser success/fail/cancel redirects are not confirmation inputs.

## 6. Lazy hold expiry

1. Before inventory reads or booking mutations, the API evaluates `paymentGraceUntil > serverNow`.
2. Holds are reclaimable immediately after grace, even if cron has not run.
3. The expiry cron creates bounded batches of stale bookings.
4. Each stale booking is changed in a MongoDB transaction:
   - `pending_payment` to `expired`
   - matching `held` allocations to `expired`
   - user hold slot cleared only if it still references that booking
5. Every transition is idempotent.

## 7. Passenger cancellation

1. `POST /bookings/{id}/cancel` validates owner and server time.
2. Pending or confirmed bookings are cancellable before boarding departure.
3. In one transaction:
   - set booking `cancelled`
   - set matching allocations `released`
   - clear the user's active hold slot if applicable
   - enqueue cancellation email
   - write an audit record
4. The response is `refund: null`; no refund provider call occurs.
5. Repeating cancellation returns the current cancelled state.

## 8. Staff cancellation

1. Staff provides `X-Audit-Reason` and a reason in the body.
2. The API checks role and train ownership.
3. The normal atomic cancellation state transition runs.
4. Audit logs record actor, reason, entity, request ID, and target.

## 9. Schedule cancellation

1. `POST /admin/schedules/{id}/cancel` marks the schedule cancelled immediately.
2. It creates a job-outbox record for bounded fan-out.
3. The API returns `202` without waiting for every passenger.
4. Cron processes bookings in batches.
5. Confirmed and pending bookings become cancelled, allocations release, and email jobs enqueue.
6. Replays are idempotent.
7. No refund status or provider refund call is created.

## 10. Staff PNR lookup

1. The API requires authentication and PNR search.
2. Owners receive only their own PNR match.
3. Staff requires `X-Audit-Reason`.
4. Train Operators are scoped to bookings on trains they own.
5. Admin receives all matches.
6. The lookup writes an audit record.
7. Unknown PNRs and unauthorized PNRs return `404` to reduce enumeration.

## 11. Deferred operations

The API does not implement:

- refund endpoints or refund status
- partial cancellation
- payment by cash
- offline payment confirmation
- waitlist/RAC/quota
- round-trip or multi-leg booking
- SMS/WhatsApp notifications
- PDF/QR issuance
