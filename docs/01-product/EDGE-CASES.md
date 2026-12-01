# Edge Cases

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Related:** [PRD](../00-governance/PRD.md) · [Architecture](../02-architecture/ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [User Flows](USER-FLOWS.md) · [Security](../05-quality/SECURITY.md) · [Roadmap](../06-execution/ROADMAP.md) · [Testing](../05-quality/TESTING.md) · [Project Reference](../00-governance/PROJECT_REFERENCE.md)

---

## How to read this document

Each case has a stable ID, the scenario, the expected behaviour, and the rule/requirement it traces to. “No refund” means the MVP never returns money automatically; flagged payments are resolved offline by an admin.

---

## 1. Authentication and accounts

| ID | Scenario | Expected behaviour | Ref |
|---|---|---|---|
| EC-01 | Register with an email that already exists | `201`-style generic response; no account enumeration; existing account is not modified | FR-AUTH-01, T-16 |
| EC-02 | Register with uppercase/mixed-case email | Normalise to lowercase; uniqueness is case-insensitive | DB §3.1 |
| EC-03 | Register with a 7-character password | `400 VALIDATION_ERROR` with field message | FR-AUTH-01 |
| EC-04 | Register with a common password (`password123`) | `400 VALIDATION_ERROR` (blocklist) | SEC §5.1 |
| EC-05 | Verify email with an expired token | `400`; offer resend | FR-AUTH-01 |
| EC-06 | Verify email twice with the same token | Second call returns `200 {verified:true}` or `400`; no duplicate verification side effect | BR-DATA-03 |
| EC-07 | Book before verifying email | `403 EMAIL_NOT_VERIFIED`; booking is not created | FR-BOOK-01 |
| EC-08 | Login with wrong password 5 times in 15 minutes | `423 ACCOUNT_LOCKED`; unlock after 15 minutes | SEC §5.2 |
| EC-09 | Login while suspended | `403 FORBIDDEN`; generic message | BR-ROLE-06 |
| EC-10 | Refresh with an invalidated/rotated Better Auth session | `401`; revoke or invalidate the affected session family | SEC §5.3 |
| EC-11 | Refresh with a valid token but missing CSRF header | `403`; no rotation | SEC §10.1 |
| EC-12 | Reuse a password-reset token | `400`; no password change | FR-AUTH-03 |
| EC-13 | Reset password while logged in elsewhere | All refresh families revoked; user must log in again | FR-AUTH-03 |
| EC-14 | Request password reset for an unknown email | Always `202`; no email sent | T-16 |
| EC-15 | Staff logs in from a new country | Login allowed; alert generated; audit recorded | SEC §5.2 |
| EC-16 | Passenger changes role in a request body | Ignored; role comes from the database | SEC §6.3 |
| EC-17 | Access token expires mid-booking | `401`; client refreshes and retries the same idempotency key | API §8 |
| EC-18 | User deletes account with a future confirmed booking | Account deletion is blocked until the trip passes or the booking is cancelled; no refund | BR-DATA-09 |

---

## 2. Catalog and schedules

| ID | Scenario | Expected behaviour | Ref |
|---|---|---|---|
| EC-19 | Create a station with a duplicate code | `409`; code is unique | DB §3.4 |
| EC-20 | Create a train with a duplicate train number | `409`; train number is unique | DB §3.5 |
| EC-21 | Route has fewer than 2 stops | `400 VALIDATION_ERROR` | API §6.3 |
| EC-22 | Route stop offsets are not strictly increasing | `400 VALIDATION_ERROR` | API §6.3 |
| EC-23 | Route fare is 0 or negative | `400 VALIDATION_ERROR` | BR-FARE-09 |
| EC-24 | Edit a published route | `409`; create a new version instead | BR-FARE-06 |
| EC-25 | Publish a route with a station that is inactive | `400`; reactivate the station or choose another | FR-CAT-01 |
| EC-26 | Create a schedule for a train/date that already has an active one | `409`; one active schedule per train per date; a cancelled one may be replaced | A-02 |
| EC-27 | Create a schedule with an unpublished route | `400`; only published routes can be scheduled | UF-09 |
| EC-28 | Create a schedule in the past | `400 VALIDATION_ERROR` | FR-CAT-04 |
| EC-29 | Coach template has 0 seats | `400`; every coach needs at least 1 seat | DB §3.5 |
| EC-30 | Coach template columns do not divide seat count | Allowed; last row is partially filled | DB §3.5 |
| EC-31 | Schedule creation fails after creating some seats | Whole operation aborts; no partial seat set | I-09 |
| EC-32 | Edit a schedule after the first booking | `409`; cancel and recreate instead | UF-09 |
| EC-33 | Cancel a schedule that is already cancelled | Idempotent `200/202`; no duplicate fan-out | BR-SCHED-09 |
| EC-34 | Cancel a schedule after origin departure | `409`; cancellation window closed | BR-SCHED-02 |
| EC-35 | Deactivate a train with future schedules | `409`; cancel future schedules first | FR-CAT-02 |
| EC-36 | Deactivate a station used by future routes | `409`; remove it from routes first | FR-CAT-01 |
| EC-37 | Operator edits a train they do not own | `403 FORBIDDEN` | BR-ROLE-03 |
| EC-38 | Admin edits any train | Allowed; audited | BR-ROLE-01 |
| EC-39 | Route has 20 stops | Allowed; segment math still uses `[fromSeq,toSeq)` | BR-SEG-01 |
| EC-40 | Schedule crosses midnight | `serviceDate` is the origin departure date; boarding/arrival may be the next day. Search uses the origin date in MVP | BR-TIME-01 |
| EC-41 | Schedule arrives before it departs (bad offsets) | Rejected at route validation | API §6.3 |
| EC-42 | Fare changed after schedules were published | Existing schedules keep their snapshot; new schedules use the new route version | BR-FARE-05 |
| EC-43 | Seat generation creates duplicate seat numbers | Prevented by unique index; schedule creation fails and retries | I-08 |

---

## 3. Search and seat map

| ID | Scenario | Expected behaviour | Ref |
|---|---|---|---|
| EC-44 | Search with an unknown station code | `400 VALIDATION_ERROR` | API §3.1 |
| EC-45 | Search with destination before origin | `400`; explain stop order | BR-SEG-08 |
| EC-46 | Search for a past date | `400` or empty state; past dates disabled | UF-03 |
| EC-47 | Search for today after the 5-minute cutoff | Trip appears with “Booking closed” | BR-TIME-03 |
| EC-48 | `passengers=5` | `400`; max 4 | BR-BOOK-01 |
| EC-49 | `availableSeats < passengers` | Trip shown as “Sold out” for that party size | UF-03 |
| EC-50 | Availability changes between search and booking | Booking re-checks and may return `409 SEAT_UNAVAILABLE` | BR-SEAT-03 |
| EC-51 | Seat map requested for a cancelled schedule | `404`/`409`; no map | API §3.3 |
| EC-52 | Seat map requested without a valid segment | `400` | API §3.3 |
| EC-53 | Seat map shows a seat as available, but it is taken on submit | `409`; refresh the map; no partial booking | EC-50 |
| EC-54 | Two users load the same seat map | Both see availability; only one can hold the seat | BR-SEAT-07 |
| EC-55 | Seat map exposes passenger names | Never; only seat state | BR-SEAT-12 |
| EC-56 | Search returns 0 trips | Empty state with nearby-date suggestions | UF-03 |
| EC-57 | Search is slow (>1 s) | Return partial results? No — return complete results or `503`; client shows retry | NFR-PERF-01 |
| EC-58 | Station code has trailing spaces | Trim and uppercase before lookup | API §1 |

---

## 4. Booking and holds

| ID | Scenario | Expected behaviour | Ref |
|---|---|---|---|
| EC-59 | 0 passengers | `400 VALIDATION_ERROR` | BR-BOOK-01 |
| EC-60 | 5 passengers | `400 VALIDATION_ERROR` | BR-BOOK-01 |
| EC-61 | Passenger age 0 or 121 | `400 VALIDATION_ERROR` | BR-BOOK-02 |
| EC-62 | Passenger name is only whitespace | `400 VALIDATION_ERROR` | BR-BOOK-02 |
| EC-63 | Invalid gender value | `400 VALIDATION_ERROR` | BR-BOOK-02 |
| EC-64 | `fromSeq == toSeq` | `400`; journey must span at least one segment | BR-SEG-08 |
| EC-65 | `fromSeq > toSeq` | `400` | BR-SEG-02 |
| EC-66 | Stop not on the schedule | `400` | BR-SEG-02 |
| EC-67 | Specific seats include a duplicate ID | `400`; no booking | BR-SEAT-04 |
| EC-68 | Specific seats include a seat from another schedule | `400`/`409`; no booking | BR-SEAT-04 |
| EC-69 | Specific seats count ≠ passenger count | `400` | BR-SEAT-04 |
| EC-70 | Auto-assign cannot find enough seats | `409 SEAT_UNAVAILABLE`; no partial hold | BR-SEAT-03 |
| EC-71 | Booking within 5 minutes of departure | `409 BOOKING_CLOSED` | BR-TIME-03 |
| EC-72 | Booking exactly at the cutoff boundary | Closed when `now >= departureAt - 5 min`; define boundary consistently and test | BR-TIME-03 |
| EC-73 | User already has an active hold | `409 ACTIVE_HOLD_EXISTS`; return the existing booking ID | BR-HOLD-07 |
| EC-74 | User's previous hold expired but cron has not run | New booking allowed; old hold slot is reclaimed | BR-HOLD-08 |
| EC-75 | Two concurrent booking requests from one user | Exactly one succeeds; the other gets `409 ACTIVE_HOLD_EXISTS` | I-06 |
| EC-76 | Two concurrent requests for the same seat/segment | Exactly one wins; the other retries or gets `409` | I-01 |
| EC-77 | Concurrent requests for adjacent segments | Both succeed | BR-SEG-05 |
| EC-78 | Concurrent requests for overlapping segments | One succeeds; the other gets `409` | BR-SEG-04 |
| EC-79 | Booking transaction fails after updating 2 of 3 seats | Transaction aborts; no seats held | BR-SEAT-03 |
| EC-80 | Hold expires while the user is on the payment page | Payment session creation fails with `409 BOOKING_EXPIRED` | BR-HOLD-09 |
| EC-81 | Hold expires during provider checkout | Payment may still arrive; it is flagged, not confirmed | BR-HOLD-09 |
| EC-82 | User cancels a pending booking | Seats released; hold slot cleared; no payment | BR-HOLD-11 |
| EC-83 | User abandons a pending booking | Expiry job marks it `expired`; seats free at grace end | BR-HOLD-12 |
| EC-84 | PNR collision | Retry generation; unique index guarantees no duplicate | I-07 |
| EC-85 | Duplicate booking request with the same idempotency key and body | Return the original `201` response | API §8 |
| EC-86 | Same idempotency key with a different body | `409 IDEMPOTENCY_KEY_REUSED` | API §8 |
| EC-87 | Same idempotency key while the first request is still running | `409 IDEMPOTENCY_IN_PROGRESS` with `Retry-After` | API §8 |
| EC-88 | Idempotency key older than 24 hours | Treated as new; may create a second booking if the first still exists | API §8 |
| EC-89 | Booking for a cancelled schedule | `409 SCHEDULE_CANCELLED` | BR-BOOK-10 |
| EC-90 | Booking after the schedule has departed | `409 BOOKING_CLOSED` | BR-TIME-03 |
| EC-91 | Booking's user is suspended mid-flow | `403`; no booking | BR-ROLE-06 |
| EC-92 | Seat allocation succeeds but booking insert fails | Transaction aborts; seats are not held | I-01 |
| EC-93 | Booking with a seat position preference that cannot be met | Auto-assign ignores the preference; booking succeeds | BR-SEAT-06 |
| EC-94 | Booking split across coaches | Allowed only when no single coach has enough seats | BR-SEAT-07 |
| EC-95 | Booking list pagination cursor is invalid | `400 VALIDATION_ERROR` | API §1 |
| EC-96 | User requests another user's booking by ID | `404` (not `403`) to avoid existence leaks | T-06 |
| EC-97 | PNR lookup by a non-owner | `404`; no data | D-17 |
| EC-98 | PNR lookup by staff without a reason | `400`; reason required | BR-ROLE-07 |
| EC-99 | PNR lookup by staff for another operator's train | `403`/`404`; scoped access | BR-ROLE-03 |

---

## 5. Payments

| ID | Scenario | Expected behaviour | Ref |
|---|---|---|---|
| EC-100 | Payment session for a confirmed booking | `409 PAYMENT_ALREADY_SUCCEEDED` | API §4.5 |
| EC-101 | Payment session for a cancelled/expired booking | `409`; no session | BR-PAY-04 |
| EC-102 | Payment session after grace but before departure | `409 BOOKING_EXPIRED` | BR-HOLD-09 |
| EC-103 | Payment session created twice with the same idempotency key | Same `gatewayUrl` returned | API §8 |
| EC-104 | Payment session created twice with different keys | Reuse the unexpired session; no duplicate provider init | BR-PAY-05 |
| EC-105 | SSLCOMMERZ init times out | `502 PAYMENT_PROVIDER_UNAVAILABLE`; booking stays held; retry allowed | ARCH §12 |
| EC-106 | User closes the browser after paying | IPN still confirms; email is sent; booking visible on next login | UF-06 |
| EC-107 | Browser redirect says success but no IPN yet | Booking stays `pending_payment`; client polls; reconciliation catches up | BR-PAY-07 |
| EC-108 | Browser redirect says fail but IPN says success | IPN wins; booking confirmed | BR-PAY-06 |
| EC-109 | IPN arrives twice | Deduped; second is ignored | BR-PAY-08 |
| EC-110 | IPN for an unknown `tran_id` | Store `orphan`; respond `200`; alert admin | ARCH §9.4 |
| EC-111 | IPN amount differs from booking total | `flagged`; no confirmation; security alert | BR-PAY-11 |
| EC-112 | IPN currency is not BDT | `flagged`; no confirmation | BR-PAY-03 |
| EC-113 | IPN `val_id` fails validation | `400`; no confirmation; alert | SEC §7.3 |
| EC-114 | IPN arrives before the payment record is committed | Store event; retry processing; reconcile | ARCH §9.5 |
| EC-115 | Payment succeeds after seats were reallocated | `flagged`; booking stays `expired`; no refund | BR-HOLD-10 |
| EC-116 | Payment succeeds after grace but seats are still free | `flagged`; booking is not revived | BR-HOLD-09 |
| EC-117 | Duplicate successful payment for one booking | Second payment `flagged`; admin resolves offline | BR-PAY-09 |
| EC-118 | Payment succeeds for a booking cancelled by staff | `flagged`; admin resolves offline | BR-SCHED-07 |
| EC-119 | Payment succeeds after departure | `flagged`; no confirmation | BR-PAY-16 |
| EC-120 | User pays, then cancels before confirmation | Cancellation wins if it commits first; later IPN flags the payment | EC-118 |
| EC-121 | Payment confirmation transaction fails after provider success | IPN retries; reconciliation confirms; no double confirmation | ARCH §9.5 |
| EC-122 | Reconciliation finds a successful payment with no IPN | Confirms if within grace and seats held; otherwise flags | ARCH §9.5 |
| EC-123 | Reconciliation finds a failed payment | Marks `failed`; booking remains pending until expiry | ARCH §9.5 |
| EC-124 | User retries payment after a failure | New `tran_id`; old payment stays `failed` | BR-PAY-05 |
| EC-125 | Provider dashboard shows a payment not in RTBS | Admin creates a manual note; reconcile by `tran_id` | UF-11 |
| EC-126 | Webhook endpoint flooded | Rate limit; dedupe; bounded processing | T-14 |
| EC-127 | Card data appears in a webhook payload | Redact before storage; never log | SEC §8.3 |
| EC-128 | Refund is requested by a passenger | Not supported; cancellation is non-refundable | D-03 |
| EC-129 | Admin wants to refund a duplicate payment | Handled offline; record a note; no API refund | BR-PAY-09 |

---

## 6. Cancellation

| ID | Scenario | Expected behaviour | Ref |
|---|---|---|---|
| EC-130 | Passenger cancels a confirmed booking before departure | Seats released; status `cancelled`; no money returned | BR-CANCEL-01/03 |
| EC-131 | Passenger cancels twice | Second call returns `200` with the current state | BR-CANCEL-06 |
| EC-132 | Passenger cancels after departure | `409 BOOKING_NOT_CANCELLABLE` | BR-CANCEL-07 |
| EC-133 | Passenger cancels an expired booking | `409`/`200` with `expired`; no state change | BR-CANCEL-07 |
| EC-134 | Passenger cancels someone else's booking | `404` | T-06 |
| EC-135 | Staff cancels without a reason | `400`; reason required | BR-CANCEL-08 |
| EC-136 | Staff cancels a booking on another operator's train | `403`/`404` | BR-ROLE-03 |
| EC-137 | Cancellation and payment IPN race | One state transition wins; if cancellation wins, payment is flagged | EC-120 |
| EC-138 | Cancellation transaction fails after releasing one seat | Transaction aborts; no partial release | I-10 |
| EC-139 | Schedule cancellation with 500 bookings | `202`; cron cancels in batches; progress visible | BR-SCHED-08 |
| EC-140 | Cron dies mid-schedule-cancellation | Next run resumes pending bookings; idempotent | BR-SCHED-09 |
| EC-141 | Schedule cancellation while a booking is pending payment | Booking cancelled; later payment flagged | BR-SCHED-07 |
| EC-142 | Passenger expects a refund after cancellation | UI shows “No money will be returned”; support explains policy | BR-CANCEL-04 |
| EC-143 | Cancelled booking appears in sales report | Yes; sales use succeeded payments | BR-REP-02 |
| EC-144 | Cancelled booking's seats are resold | Allowed immediately after cancellation | BR-CANCEL-02 |

---

## 7. Staff, admin, and reports

| ID | Scenario | Expected behaviour | Ref |
|---|---|---|---|
| EC-145 | Admin changes their own role to passenger | Allowed only if another admin remains; otherwise `409` | BR-ROLE-05 |
| EC-146 | Last admin is suspended | `409`; at least one active admin required | BR-ROLE-05 |
| EC-147 | Operator views sales for another operator's train | `403`/empty; scoped | BR-REP-07 |
| EC-148 | Report range has no sales | `200` with zero totals and empty series | BR-REP-01 |
| EC-149 | Report range is inverted (`from > to`) | `400 VALIDATION_ERROR` | API §6.7 |
| EC-150 | Occupancy for a schedule with 2 stops | `capacitySeatSegments = seats × 1` | BR-REP-05 |
| EC-151 | Occupancy with cancelled bookings | Cancelled seat-segments are not counted as occupied | BR-REP-06 |
| EC-152 | Audit log is edited via API | No update/delete endpoint; append-only | SEC §12 |
| EC-153 | Staff views PII without a reason | `400`; audit not written | BR-ROLE-07 |
| EC-154 | Admin resolves a flagged payment without a note | `400`; note required | UF-11 |
| EC-155 | Admin searches bookings by partial PNR | Require exact PNR or email; avoid broad scans | API §6.5 |
| EC-156 | Operator creates a schedule for a train they do not own | `403` | BR-ROLE-03 |
| EC-157 | Admin cancels a schedule with a 500-char reason | Accepted up to 500; beyond that `400` | API §6.4 |
| EC-158 | Staff account is suspended while logged in | Access token may work until expiry; refresh fails; sensitive actions re-check status | SEC §5.4 |

---

## 8. Data, infrastructure, and operations

| ID | Scenario | Expected behaviour | Ref |
|---|---|---|---|
| EC-159 | Atlas primary failover during booking | Retryable write; client retries with same idempotency key; no double booking | ARCH §12 |
| EC-160 | Redis is down during login | Fail closed; `503`; alert | SEC §11 |
| EC-161 | Redis is down during search | Fail open with local fallback; log | SEC §11 |
| EC-162 | Cron does not run for 24 hours | Availability stays correct (lazy expiry); stale bookings cleaned later | BR-HOLD-04 |
| EC-163 | Email provider is down | Outbox retries; booking remains confirmed | ARCH §12 |
| EC-164 | Email is sent twice | Provider idempotency key + outbox status prevent duplicates where supported; otherwise duplicate email is tolerable | ARCH §10.1 |
| EC-165 | Clock skew between API instances | Use one time source; grace checks re-read server time; tests include margin | BR-TIME-07 |
| EC-166 | Bangladesh timezone has no DST | Fixed UTC+6; no DST edge case | BR-TIME-01 |
| EC-167 | Service date crosses midnight | Origin departure date is `serviceDate`; boarding/arrival may be next day | EC-40 |
| EC-168 | Backup restore loses a payment record | Reconciliation re-queries SSLCOMMERZ and repairs | DB §9 |
| EC-169 | PII retention job fails | Alert; data remains but is not deleted early; retry | BR-DATA-01 |
| EC-170 | Anonymisation runs while a report is open | Report may show anonymised names; amounts unchanged | BR-DATA-08 |
| EC-171 | Seat cleanup deletes a seat still referenced by a booking | Only seats >30 days past departure are deleted; booking stores seat number | DB §8 |
| EC-172 | Duplicate PNR after restore | Unique index prevents insert; regenerate | I-07 |
| EC-173 | Malformed JSON body | `400 VALIDATION_ERROR`; no stack trace | API §1.1 |
| EC-174 | Request body >100 KB | `413`/`400`; rejected before parsing | SEC §11 |
| EC-175 | Unknown route | `404` JSON envelope | API §1.1 |
| EC-176 | Method not allowed | `405` with `Allow` header | API §1.3 |
| EC-177 | SQL/NoSQL injection attempt in `pnr` | Treated as a literal string; no operator injection | SEC §9 |
| EC-178 | XSS payload in passenger name | Stored escaped; rendered as text; CSP blocks scripts | SEC §9 |
| EC-179 | Open-redirect attempt via `redirectUrl` | No such parameter; redirect URLs are fixed | SEC §9 |
| EC-180 | Cron endpoint called without secret | `401`; no work performed | API §7 |
| EC-181 | Cron endpoint called with wrong secret | `401`; constant-time compare | SEC §7.3 |
| EC-182 | Vercel function timeout during schedule cancellation | Request returns `202` before fan-out; cron continues | BR-SCHED-08 |
| EC-183 | MongoDB connection pool exhausted | Requests queue briefly then `503`; alert | ARCH §12 |
| EC-184 | Search returns stale availability | Availability is live; no caching; if cached later, TTL ≤5 s | API §10 |
| EC-185 | User has two tabs open on the same booking | Both see the same state; payment session reuse prevents duplicate init | BR-PAY-05 |
| EC-186 | Browser back button after payment | Booking detail reflects server state; never trust the redirect | BR-PAY-07 |
| EC-187 | Double-click “Cancel booking” | Idempotent; one cancellation, one email | BR-CANCEL-06 |
| EC-188 | Double-click “Pay now” | Idempotency key + session reuse; one provider session | API §8 |
| EC-189 | Payment succeeds but email fails | Booking confirmed; outbox retries; admin can resend | ARCH §12 |
| EC-190 | Admin manually marks a flagged payment resolved | Note + audit; booking state unchanged unless explicitly handled offline | UF-11 |
| EC-191 | Passenger is promoted to Train Operator | Role change sets `mustResetPassword`, revokes sessions, emails a reset link; login is blocked until a 12+ character password is set | BR-ROLE-09 |

---

## 9. Highest-risk cases (must-have tests)

| Rank | Case | Why |
|---|---|---|
| 1 | EC-76/EC-78 — concurrent same/overlapping seat | Core inventory invariant |
| 2 | EC-75 — concurrent holds by one user | One-hold rule |
| 3 | EC-115/EC-116 — late payment | Money taken without a seat |
| 4 | EC-117 — duplicate payment | Double charge |
| 5 | EC-111/EC-113 — amount/validation mismatch | Fraud |
| 6 | EC-130/EC-142 — no-refund cancellation | Customer/legal risk |
| 7 | EC-139/EC-140 — schedule cancellation fan-out | Many affected bookings |
| 8 | EC-96/EC-97 — IDOR/PNR enumeration | PII leak |
| 9 | EC-159 — failover during booking | Consistency under failure |
| 10 | EC-162 — cron outage | Correctness without cron |

---

*End of Edge Cases. Revision 2 reflects the locked MVP. No application code has been written.*
