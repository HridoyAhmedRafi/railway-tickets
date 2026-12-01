# Architecture and Database Review

> **Project:** Railway Ticket Booking System (RTBS) - Bangladesh MVP
> **Status:** Stage 1 architecture review
> **Related:** [Project Reference](../00-governance/PROJECT_REFERENCE.md) · [Architecture](ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [Security](../05-quality/SECURITY.md) · [Edge Cases](../01-product/EDGE-CASES.md) · [Testing](../05-quality/TESTING.md)

---

## 1. Review scope and conclusion

The revised documentation set is suitable as a planning baseline. It consistently preserves the locked MVP decisions: one railway operator, flat-fare routes, 1-4 passengers, a 10-minute hold plus 2-minute grace, segment-aware seat inventory, SSLCOMMERZ validation, no refunds, and MongoDB transaction-based consistency.

The strongest parts of the design are:

- The segment model and overlap predicate are consistent across documents.
- A per-seat document is an appropriate concurrency boundary for the pilot scale.
- MongoDB transactions are used for the three operations that require atomicity: booking, payment confirmation, and cancellation.
- Lazy expiry is a valid correctness mechanism, independent of cron availability.
- The transactional outbox and bounded cron batches avoid an unnecessary worker or message broker.
- The API documentation consistently separates hosted-checkout redirects from authoritative IPN/reconciliation state changes.

Implementation should not start until the blocking findings below are resolved. The core architecture does not need a redesign.

---

## 2. Architecture assessment

### 2.1 Module boundaries

The modular-monolith boundary is appropriate for the scale and team size. One Express API and one Next.js application avoid distributed transactions and deployment coordination. The proposed module ownership is generally correct:

- Identity owns credentials, sessions, roles, and verification.
- Scheduling owns schedule snapshots and seat generation.
- Booking owns holds and cancellations.
- Payment owns provider sessions and confirmation evidence.
- Outbox owns durable asynchronous work.

One dependency direction needs to be explicit in implementation: Payment must call an exported Booking confirmation service, never import booking persistence internals. Similarly, Scheduling should call Booking cancellation operations rather than mutate bookings and seats directly.

### 2.2 Data flow

The main flows are coherent:

- Browser requests are validated and resolved into server-side fares and seat state.
- A booking transaction claims the active-hold slot, validates the schedule, and pushes allocation entries.
- SSLCOMMERZ receives only the server-calculated amount.
- Provider validation and state confirmation occur outside the provider call and inside the MongoDB transaction.
- Cancellation and expiry mutate booking, seat, and user hold state transactionally.
- Cron endpoints consume bounded batches of outbox and retry work.

The system should avoid provider calls inside database transactions. This is already specified and should remain mandatory.

### 2.3 Technology choices

The proposed choices are proportionate:

- MongoDB Atlas replica set is required for the approved transaction model.
- A 10-minute hold does not require Redis or a dedicated queue.
- Upstash Redis is appropriate only for distributed rate limiting.
- MongoDB TTL is suitable for transient documents, not as the expiry correctness mechanism.
- Vercel Cron and outbox jobs are suitable for the MVP volume.

Official MongoDB guidance supports bounded replica-set transactions, majority write concern, and TTL for separate cleanup. MongoDB documentation also recommends keeping transactions short and avoiding provider or network calls inside them.

References:

- [MongoDB Transactions](https://www.mongodb.com/docs/manual/core/transactions/)
- [MongoDB Transaction Retry](https://www.mongodb.com/docs/manual/core/transactions-transaction-retry/)
- [MongoDB TTL Indexes](https://www.mongodb.com/docs/manual/core/index-ttl/)
- [MongoDB $elemMatch](https://www.mongodb.com/docs/manual/reference/operator/query/elemMatch/)

---

## 3. Database review

### 3.1 Seat inventory model

The per-seat document with embedded allocations is an appropriate design for the locked segment model. It gives a clear transaction boundary and prevents a second blocking allocation for an overlapping segment when the conditional update is implemented correctly.

The blocking predicate is correct:

```text
confirmed
OR (held AND paymentGraceUntil > now)
```

This predicate must be combined with:

```text
allocation.fromSeq < requested.toSeq
AND requested.fromSeq < allocation.toSeq
```

The seat update, availability calculation, and conflict tests must share one implementation. A divergence would be a critical defect.

### 3.2 Holding and expiration

The active hold on `users` and the per-seat held allocations provide two necessary but separate guarantees:

- One active hold per user.
- No two blocking allocations for an overlapping segment.

The `activeHoldExpiresAt` value should remain the `paymentGraceUntil`, not `holdExpiresAt`, because it represents when the hold slot becomes reclaimable.

Lazy expiry is correctly positioned as the data-consistency mechanism. TTL and cron must never be the only availability check.

### 3.3 Transaction model

The proposed transaction boundaries match MongoDB's strengths:

- A booking transaction should touch only MongoDB collections and one bounded set of seats.
- Confirmation should re-check status and grace before changing seat, booking, payment, user, outbox, and audit state.
- Cancellation should release all allocations and clear the hold in the same transaction.

The transaction must use snapshot read concern and majority write concern. Retryable write and transient transaction errors should be handled only around the full transactional operation. The API should retry with the same idempotency key, not create an additional booking.

### 3.4 Indexes

The proposed indexes cover the documented access patterns, but the following should be confirmed during schema implementation:

- A compound search index must support schedule date and route-stop station lookup.
- The schedule partial unique index must use only `scheduled` and `completed` for the active-schedule invariant.
- The PNR unique index is required forever and must not be removed during anonymisation.
- `providerPaymentId` remains a partial unique index because it may be assigned only after validation.
- Outbox claiming requires a compound index on status plus next-attempt time.
- Lock claim fields and indexes must support stale lease recovery.

Indexes should be created and verified before load testing.

### 3.5 Retention

The retention design is acceptable. TTL indexes, account anonymisation, and seat cleanup are separate mechanisms and must not enforce booking correctness.

One correction is required before implementation: anonymisation must preserve the seat-number snapshot and PNR while removing passenger PII. It must not delete or null the `passengers[].seatId` when `seats` cleanup is expected, because the booking snapshot should remain usable for an owner and support audit.

---

## 4. Critical findings

### F-01 - Route draft/published lifecycle is incomplete

**Severity:** High

The API and edge cases support draft routes, unpublished routes, and published immutable routes. The database schema currently shows `routes.status` as `published`, and the route collection index does not define a draft status.

**Recommended improvement:**

- Define `status: "draft" | "published"` in the route schema.
- Require exactly one published version for scheduling only.
- Define the numbering/identity rule for draft and published versions.
- Keep published route documents immutable.

This is a schema clarification, not a new business feature.

### F-02 - Idempotency reservation is not fully specified

**Severity:** Critical

The API defines `IN_PROGRESS`, but the booking transaction description marks the idempotency record completed inside the booking transaction and does not specify the atomic reservation step that occurs before the transaction begins.

**Recommended improvement:**

- Reserve `(userId, key)` before booking work starts.
- Store the hash, status `in_progress`, and request fingerprint.
- Return `IN_PROGRESS` for concurrent replay.
- Complete the record with status and response in the same transaction as the booking, or use a separate transaction with a strictly defined two-phase response.
- Preserve the response and hash for 24 hours.

The implementation must make duplicate booking replay safe under concurrent requests and MongoDB failover.

### F-03 - Payment record may not exist before provider init

**Severity:** Critical

Session creation currently calls SSLCOMMERZ before persisting the payment attempt. An IPN or browser callback can arrive before the local initiated record is committed.

**Recommended improvement:**

- Generate `tran_id` and persist a bounded payment record first as `initiated`.
- Call the provider adapter with the stored server-side amount.
- Store the gateway URL and provider session result.
- If provider init fails, mark the attempt `failed` or leave it `initiated` for reconciliation, as approved by the provider adapter policy.

No provider call belongs inside a MongoDB transaction.

### F-04 - Payment session reuse needs a precise state rule

**Severity:** High

The API says to reuse an “unexpired session”, but the payment status state includes `initiated`, `pending`, `failed`, `cancelled`, and `succeeded`. It does not define whether a failed or cancelled attempt may reuse its gateway URL.

**Recommended improvement:**

- Reuse only an existing `initiated` or `pending` session for the same booking that is before grace.
- Create a new provider attempt after a provider-reported `failed` or `cancelled` status.
- Keep each attempt identified by a new unique `tran_id`.
- Continue to require one idempotency response for repeated calls with the same key.

### F-05 - Staff refresh lifetime needs an absolute expiry field

**Severity:** High

Security and testing require Better Auth staff sessions to remain within an 8-hour absolute lifetime. Better Auth's configured session fields and plugin options must enforce both rolling and absolute limits explicitly.

**Recommended improvement:**

- Configure a Better Auth session or JWT plugin that exposes/maintains an absolute staff expiry.
- Set the staff absolute expiry to login time plus 8 hours.
- Reject refresh/session extension when the absolute expiry has passed.
- Add a reuse-revocation and absolute-lifetime regression test.

### F-06 - Flagged payment resolution fields are inconsistent

**Severity:** High

The API defines `PATCH /admin/payments/{id}/note` with `resolved: true`, while the `payments` schema has `adminNote` but no resolution state or resolver identity.

**Recommended improvement:**

- Add `adminResolvedAt` and `adminResolvedBy` or an explicit `resolutionStatus`.
- Keep `flagged` as the financial state unless the business decision requires a separate resolved state.
- Make the API PATCH semantics match the schema and audit the resolution.

### F-07 - Train and coach mutations need snapshot immutability

**Severity:** High

Schedules snapshot coaches, and existing schedules must remain stable. It is not explicit whether editing a train's coach templates is allowed while future schedules already exist.

**Recommended improvement:**

- Reject coach-template changes when any future scheduled booking-bearing schedule exists.
- Otherwise, version or snapshot coach templates as part of the train change.
- Never modify generated seat documents retroactively.

This follows the same immutable-snapshot principle already applied to published routes.

### F-08 - Retry and concurrency behavior needs shared implementation

**Severity:** High

The booking flow permits retry after write conflicts and says concurrent seat requests should retry or return 409. The exact retry budget and exception handling are not assigned to a service boundary.

**Recommended improvement:**

- Implement one booking-allocation service that owns transaction retry and PNR generation.
- Retry only after a transient transaction or write conflict.
- Do not retry a provider, validation, or permanent state-conflict result.
- Use a bounded backoff and one final conflict response.

### F-09 - Search availability may become a hot read

**Severity:** Medium

The pilot estimate is modest, but live counting across every seat for every schedule may become expensive if 50 schedules grow to many more coaches or concurrent searches.

**Recommended improvement:**

- Start with indexed per-seat queries and the current segment count.
- Add a schedule/segment availability counter only if measured p95 or hot-seat contention demonstrates a need.
- Keep the per-seat allocation as the authoritative source even if counters are introduced.

This avoids premature cache and counter complexity.

### F-10 - Trusted client IP handling is underdefined

**Severity:** Medium

Rate limits are based on IP, but Vercel egress and proxy headers require a trusted-proxy policy.

**Recommended improvement:**

- Derive client IP only from a runtime-trusted Vercel/client-address mechanism.
- Never trust arbitrary `X-Forwarded-*` values for authentication or authorization decisions.
- Hash or truncate IP values in audit and log data according to privacy policy.

---

## 5. Payment and cancellation review

### 5.1 Payment confirmation

The confirmation transaction is sufficient in principle:

1. Verify payment evidence.
2. Re-check booking status.
3. Re-check grace and allocation state.
4. Confirm allocations and booking.
5. Update payment and clear hold slot.
6. Insert email and audit records.

The implementation must verify all allocations for the booking, not only count passenger entries. It should also detect whether each allocation is still `held` for the stored segment and still belongs to the booking.

### 5.2 Payment races

Cancellation and IPN races are terminal-state-safe if both operations use transactions and re-check the booking status. A cancellation must never later be confirmed by payment. A payment success after cancellation or grace must be marked `flagged`.

### 5.3 Refund handling

The no-refund decision is consistent across all documents. The architecture should not introduce refund status, refund collections, or provider refund calls. Flagged or duplicate payments require an offline resolution workflow and an audit note.

### 5.4 Schedule cancellation

Schedule cancellation should first update the schedule and persist a job in one transaction, then process bookings in batches. Each booking cancellation should remain independently idempotent and transactional.

---

## 6. API and security review

### 6.1 Authentication

The split between 15-minute access tokens and rotating refresh cookies is appropriate. Staff role and status must be re-read for sensitive operations.

Before implementation, define:

- Refresh family absolute expiry for staff.
- Password reset behaviour for `mustResetPassword`.
- Session revocation on demotion and suspension.
- Last-active-admin protection.

### 6.2 Authorization

Object-level ownership checks must occur for:

- Booking reads and cancellation.
- PNR lookup.
- Train, route, schedule, and report operations.
- Staff payment views.

The API should use `404` for cross-owner objects where enumeration risk exists and `403` for a clearly scoped role/ownership violation where permitted by the edge-case matrix.

### 6.3 Webhooks

Webhook security should use the provider validation API rather than trusting the signature field alone. Every provider event should be deduplicated before or within state processing.

Malformed and invalid events should not alter booking state. Unknown provider transactions should be retained as orphan evidence and alert operations.

### 6.4 Security findings

- Argon2 parameters must be benchmarked in the serverless runtime.
- CORS and CSRF must cover only cookie-authenticated routes.
- Staff PII views must enforce the audit reason.
- Rate limiting must fail closed for auth and payment routes.
- Provider and database credentials must remain server-side.
- Raw IPN payloads must not be logged.
- The PNR lookup rate limit must be tested for owner and staff roles.

---

## 7. Scalability and reliability risks

| Risk | Likelihood | Impact | Mitigation |
|---|---:|---:|---|
| MongoDB write conflicts on popular seats | Medium | High | Conditional updates, sorted seat writes, bounded retries, conflict metrics |
| Idempotency race creates duplicate holds | Low | Critical | Atomic key reservation and transaction replay semantics |
| Seat allocation array grows | Low | Medium | Cancel/expiry pruning and seat cleanup after departure |
| Payment callback during session persistence | Medium | High | Persist initiated payment before provider call; reconcile by `tran_id` |
| Staff refresh sliding beyond 8 hours | Low | High | Store and enforce absolute staff expiry |
| Cron overlaps or stale leases | Medium | Medium | Atomic lease claim, lease expiry, bounded batches |
| Provider validation unavailable | Medium | High | Store evidence as `pending`; reconciliation retries |
| Search latency grows | Medium | Medium | Indexed live counts first; measured counter/cache later |
| MongoDB primary failover | Low | High | Retryable writes, transient transaction retry, majority writes |
| No refund customer dispute | High | High | Clear warnings, support script, legal review |

No dedicated worker or cache is justified at the stated pilot scale.

---

## 8. Resolved versus unresolved decisions

### 8.1 No change to approved business decisions

The review does not change:

- D-01 through D-18.
- D-20 no refund engine.
- D-21 email-only notifications.
- D-22 general inventory.
- D-23 separate bookings.
- D-24 single operator.
- D-27 SSLCOMMERZ only.
- D-28 provider-neutral email adapter; no provider is approved.
- D-29 cron-only work in MVP.

### 8.2 Unresolved implementation decisions

These require product, security, or operations approval before implementation:

1. Route draft status and version numbering.
2. Exact idempotency reservation transaction boundary.
3. Payment initiated-record policy if provider initialization fails.
4. Whether failed/cancelled payment sessions may be reused or must create a new provider attempt.
5. Better Auth session/JWT mode and staff 8-hour absolute-expiry configuration.
6. Flagged-payment resolution fields and resolved-state semantics.
7. Coach-template mutation restriction for trains with future schedules.
8. Maximum cron batch sizes and function-duration targets.
9. Whether IP values should be truncated or hashed in operational logs.

None of these should be invented by an implementation agent.

---

## 9. Database decision record

| ID | Decision | Rationale |
|---|---|---|
| ADR-011 | Keep segment allocations embedded in seat documents | Best match for a small set of schedule seats and atomic conditional updates |
| ADR-012 | Keep lazy expiry independent of TTL and cron | Correctness must hold even when cleanup is delayed |
| ADR-013 | Keep payment provider calls outside MongoDB transactions | Prevents long network waits and transaction abort/retry problems |
| ADR-014 | Keep one active-hold field on the user plus seat allocations | Separates user-level hold rate control from inventory correctness |
| ADR-015 | Keep PNR in the immutable booking snapshot | PNR remains unique forever and supports ticket lookup after anonymisation |
| ADR-016 | Keep transactional outbox for email and schedule-cancellation fan-out | Removes the need for a dedicated queue during pilot scale |
| ADR-017 | Introduce per-segment availability counters only after measured need | Avoids duplicate source-of-truth complexity before it is required |

These decisions remain subject to final Stage 1 approval.

---

## 10. Final approval checklist

Before implementation begins, the following must be confirmed:

- [ ] Architecture review findings F-01 through F-10 are accepted or rejected.
- [ ] Route draft/published lifecycle is approved.
- [ ] Idempotency reservation and replay semantics are approved.
- [ ] Payment initiated-record ordering is approved.
- [ ] Payment-session reuse rules are approved.
- [ ] Staff absolute refresh lifetime is specified.
- [ ] Flagged-payment resolution schema is specified.
- [ ] Coach-template mutation guard is approved.
- [ ] MongoDB transaction and retry settings are approved.
- [ ] Atlas replica-set, backup, and index bootstrap plans are approved.
- [ ] Redis availability and rate-limit fail-open/fail-closed policy is confirmed.
- [ ] Cron schedules and batch limits are confirmed for the Vercel runtime.
- [ ] Legal, no-refund, and 1-year retention approvals remain complete.
- [ ] All external credentials and provider access are available.
- [ ] Stage 1 architecture review is explicitly approved before code generation.

**Implementation remains blocked pending approval of this review.**
