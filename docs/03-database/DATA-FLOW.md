# Critical Booking and Payment Data Flows

## 1. Booking creation

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express API (TypeScript)
    participant D as MongoDB
    participant O as Outbox

    C->>A: POST bookings + Idempotency-Key
    A->>A: Zod validation; ignore submitted fare/seat state
    A->>D: Find idempotency key user/key
    alt Replayed completed key
        D-->>A: Stored response
        A-->>C: Original result
    else New key
        A->>D: Start transaction
        D->>D: Check verified user and no active hold
        D->>D: Re-read schedule snapshot and cutoff
        D->>D: Compute fare and selected segment server-side
        D->>D: Conditional-allocate each seat
        D->>D: Insert booking and hold slot
        D->>O: Insert audit event
        D-->>A: Commit
        A-->>C: PNR, server fare, deadlines
    end
```

The request must not supply authoritative total, fare, schedule snapshot, or availability. Server-side schedule and route data control all values.

### Booking transaction failure handling

- `DUPLICATE_KEY` on PNR: generate a new PNR and retry only if the transaction did not partially commit.
- Transaction write conflict: replay the complete create operation against current server time and state.
- `ACTIVE_HOLD_EXISTS`: no booking is created.
- Seat conflict: abort all seat writes and return a conflict.
- Idempotency replay while in progress: return `409 IDEMPOTENCY_IN_PROGRESS`; never create a second hold.

## 2. Concurrent overlap allocation

```mermaid
flowchart TD
    R[Requested segment fromSeq,toSeq) --> S[For each candidate seat]
    S --> Q{Blocking allocation overlaps segment?}
    Q -->|Yes| X[Abort all-seat transaction]
    Q -->|No| U[Append held allocation]
    U --> B{Every requested seat updated?}
    B -->|No| X
    B -->|Yes| H[Insert pending booking and hold slot]
    H --> C[Commit atomically]
```

An allocation blocks only if:

```text
status == confirmed
OR (status == held AND paymentGraceUntil > serverNow)

AND allocation.fromSeq < requested.toSeq
AND requested.fromSeq < allocation.toSeq
```

Therefore `[0,2)` and `[2,4)` may share a seat, while `[1,3)` conflicts with both intervals. An allocation update that misses because of overlap aborts the full booking.

## 3. Hold expiry

```mermaid
sequenceDiagram
    participant C as Cron
    participant A as Express API
    participant D as MongoDB

    C->>A: Authenticated bounded expiry run
    loop Up to 50 stale bookings
        A->>D: Start transaction
        D->>D: Match pending_payment and grace <= now
        D->>D: Set booking expired
        D->>D: Pull matching seat allocations
        D->>D: Clear matching user hold slot
        D->>D: Write audit
        D-->>A: Commit
    end
```

Expiry correctness is lazy and server-time based:

- Availability ignores held allocations at `paymentGraceUntil`.
- A payment after grace or departure is never confirmed.
- A new hold may replace an expired hold without waiting for cron.
- Cron is cleanup and notification work, not the sole correctness mechanism.

## 4. Payment session

```mermaid
sequenceDiagram
    participant C as Passenger
    participant A as Express API
    participant D as MongoDB
    participant P as SSLCOMMERZ

    C->>A: Create payment session
    A->>D: Load owned pending booking
    D-->>A: Server fare and grace
    A->>A: Reject expired/cancelled/late booking
    A->>D: Create or reuse controlled payment attempt
    D-->>A: tranId
    A->>P: Initiate hosted checkout
    P-->>A: gateway URL
    A-->>C: gateway URL
```

The initiated payment stores only provider transaction identifiers, server amount/currency, status, timestamps, and non-sensitive evidence. Card/wallet fields are not persisted.

Provider session reuse rules are currently unresolved. The safe default is to record one current provider attempt and never create an additional `tranId` while an initiated/pending attempt remains valid and before grace.

## 5. IPN confirmation

```mermaid
sequenceDiagram
    participant P as SSLCOMMERZ
    participant A as Express API
    participant V as Server-side validation
    participant D as MongoDB

    P->>A: IPN
    A->>V: Validate val_id/evidence
    V-->>A: Authoritative result
    A->>D: Insert/find eventKey
    alt Duplicate event
        D-->>A: Existing result
    else New event
        A->>D: Start transaction
        D->>D: Load payment and booking
        D->>D: Verify tranId amount currency
        alt Valid before grace and departure
            D->>D: Confirm held allocations
            D->>D: Confirm booking
            D->>D: Mark payment succeeded
            D->>D: Clear hold slot
            D->>D: Queue confirmation email
        else Duplicate success or late/cancelled/mismatch
            D->>D: Mark payment or duplicate attempt flagged
        end
        D-->>A: Commit
    end
```

Browser redirects never mutate state. Authoritative server-side validation or a verified IPN result is required.

## 6. Cancellation

```mermaid
flowchart LR
    R[Cancellation request] --> V[Check owner/staff scope and departure cutoff]
    V -->|Invalid| E[Reject]
    V -->|Valid| T[Transaction]
    T --> B[Set booking cancelled]
    T --> S[Remove matching allocations]
    T --> U[Clear matching hold slot]
    T --> O[Queue cancellation email]
    T --> A[Write audit]
```

Cancellation is idempotent. Repeating cancellation returns the current cancelled state. A confirmed payment remains `succeeded`; no refund record or provider refund call is created.

## 7. Schedule cancellation

```mermaid
sequenceDiagram
    participant S as Staff
    participant A as Express API
    participant D as MongoDB
    participant C as Bounded cron

    S->>A: Cancel schedule + reason
    A->>D: Transaction
    D->>D: Set schedule cancelled
    D->>D: Insert schedule_cancellation job outbox
    D->>D: Write audit
    D-->>A: Return cancelled
    loop Bounded batches
        C->>A: Process outbox
        A->>D: Cancel each pending/confirmed booking transactionally
        D->>D: Release allocations and clear hold
        D->>D: Queue passenger email
    end
```

The schedule cancellation request and fan-out are separated to stay within serverless runtime limits. The outbox and cancellation operations are idempotent.

## 8. Consistency matrix

| State | Booking | Allocation | Payment |
|---|---|---|---|
| Hold | `pending_payment` | `held` | `initiated/pending/failed/cancelled` |
| Paid | `confirmed` | `confirmed` | `succeeded` |
| Grace expired | `expired` | `released/expired` | no success, or `flagged` if late success |
| Passenger cancelled hold | `cancelled` | `released` | initiated/failed/cancelled |
| Passenger cancelled paid | `cancelled` | `released` | remains `succeeded` |
| Schedule cancelled | `cancelled` | `released` | remains succeeded if already paid |
| Duplicate/late payment | existing terminal state | no revive/reallocation | `flagged` |
