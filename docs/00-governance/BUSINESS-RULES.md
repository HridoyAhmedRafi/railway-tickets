# Business Rules

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Related:** [PRD](PRD.md) · [Architecture](../02-architecture/ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [User Flows](../01-product/USER-FLOWS.md) · [Security](../05-quality/SECURITY.md) · [Edge Cases](../01-product/EDGE-CASES.md) · [Roadmap](../06-execution/ROADMAP.md) · [Testing](../05-quality/TESTING.md) · [Project Reference](PROJECT_REFERENCE.md)

---

## 1. Scope

These rules are the single source of truth for behaviour. If code and this document disagree, the document wins until both are changed deliberately.

Locked product scope:

- One railway operator in Bangladesh.
- BDT only; no VAT; no service fee.
- No travel classes; one flat fare per route.
- 1–4 passengers per booking; every passenger pays and occupies a seat.
- Auto-assign or specific seat selection.
- 10-minute hold + 2-minute grace.
- One active hold per user.
- SSLCOMMERZ payments.
- Cancellation before departure with **no refund**.
- Email notifications only.
- General inventory only: no waitlist, RAC, Tatkal, or quotas.

---

## 2. Time rules

| ID | Rule |
|---|---|
| BR-TIME-01 | All timestamps are stored in UTC. `serviceDate` is the schedule's origin departure date in `Asia/Dhaka` (UTC+6, no DST). |
| BR-TIME-02 | A journey's departure is the scheduled departure at the **boarding station** (`fromSeq`), not the train's origin. |
| BR-TIME-03 | New bookings close **5 minutes before** departure at the boarding station. |
| BR-TIME-04 | Cancellation is allowed until departure at the boarding station. At or after departure, cancellation is rejected. |
| BR-TIME-05 | `paymentGraceUntil` is capped at the boarding-station departure time. A payment after departure never confirms a booking. |
| BR-TIME-06 | Delays do not change cutoffs or hold windows in MVP; scheduled times are used. |
| BR-TIME-07 | Server time is the only clock used for decisions. Client clocks are ignored. |

---

## 3. Fare rules

| ID | Rule |
|---|---|
| BR-FARE-01 | Currency is **BDT**; amounts are integer **poisha**. |
| BR-FARE-02 | Each published route has one `fareMinor` that applies to every journey on that route, regardless of distance, seat, or time. |
| BR-FARE-03 | There are no travel classes, no child/infant discounts, no taxes, and no service fees. |
| BR-FARE-04 | `totalMinor = farePerPassengerMinor × passengerCount`. |
| BR-FARE-05 | The fare is snapshotted onto the booking at creation. Later route changes do not alter existing bookings. |
| BR-FARE-06 | A published route is immutable. Fare changes require a new route version and new schedules. |
| BR-FARE-07 | The client never supplies an amount. The server computes the fare from the schedule snapshot. |
| BR-FARE-08 | Displayed price must equal the charged price. There are no hidden charges. |
| BR-FARE-09 | The minimum fare is 1 poisha; the maximum is 10,000,000 poisha (100,000 BDT) per passenger, enforced by validation. |
| BR-FARE-10 | Every passenger aged 1–120 pays the full fare and occupies one seat. Infants without a seat are not supported. |

### 3.1 Worked example

Route Dhaka → Chattogram, flat fare **1,200.00 BDT** (`120000` poisha). Booking for 2 passengers:

```text
farePerPassengerMinor = 120000
passengerCount        = 2
totalMinor            = 240000   (2,400.00 BDT)
```

No tax line, no fee line.

---

## 4. Segment rules

| ID | Rule |
|---|---|
| BR-SEG-01 | A route is an ordered list of stops with contiguous `seq` starting at 0. |
| BR-SEG-02 | A journey is `[fromSeq, toSeq)`; `fromSeq < toSeq`. |
| BR-SEG-03 | A booking covers exactly one contiguous segment. Multi-leg and round-trip are not supported. |
| BR-SEG-04 | Two allocations overlap iff `a.fromSeq < b.toSeq && b.fromSeq < a.toSeq`. |
| BR-SEG-05 | Adjacent segments do not overlap: `[0,2)` and `[2,4)` may use the same seat. |
| BR-SEG-06 | A seat may be sold to different bookings for non-overlapping segments. |
| BR-SEG-07 | A seat may never have two blocking allocations for overlapping segments. |
| BR-SEG-08 | The same origin and destination (`fromSeq == toSeq`) is invalid. |
| BR-SEG-09 | The boarding station determines the departure time and cancellation cutoff. |

Example:

```text
Stops: 0 Dhaka — 1 Bimanbandar — 2 Cumilla — 3 Chattogram

Seat A-12 allocations:
  Booking X: [0,2)  confirmed   (Dhaka → Cumilla)
  Booking Y: [2,3)  held        (Cumilla → Chattogram)   ✅ allowed
  Booking Z: [1,3)  requested   (Bimanbandar → Chattogram) ❌ conflicts with X and Y
```

---

## 5. Seat allocation rules

| ID | Rule |
|---|---|
| BR-SEAT-01 | Every seat belongs to exactly one schedule and one coach. |
| BR-SEAT-02 | Auto-assign is the default; specific seat selection is optional. |
| BR-SEAT-03 | Allocation is all-or-nothing. If any passenger's seat cannot be allocated, no seats are held. |
| BR-SEAT-04 | Specific selection is rejected if any requested seat is unavailable, duplicated, or not on the schedule. |
| BR-SEAT-05 | Auto-assign prefers seats in the same coach and adjacent numbers, but adjacency is not guaranteed. |
| BR-SEAT-06 | A position preference (window/aisle) is best-effort only. |
| BR-SEAT-07 | Seats are assigned per passenger; a booking's passengers may be split across coaches only if no single coach has enough seats. |
| BR-SEAT-08 | A confirmed booking cannot change seats, passengers, or segment. Cancel and rebook. |
| BR-SEAT-09 | Seat availability is evaluated for the requested segment, not the whole route. |
| BR-SEAT-10 | Seat numbers are strings (e.g., `"12"`), unique within a coach on a schedule. |
| BR-SEAT-11 | Cancelled/expired allocations stop blocking immediately. |
| BR-SEAT-12 | Seat maps never expose passenger identity or booking IDs. |

---

## 6. Hold rules

| ID | Rule |
|---|---|
| BR-HOLD-01 | Creating a booking holds the allocated seats for **10 minutes**. |
| BR-HOLD-02 | `paymentGraceUntil = min(holdExpiresAt + 2 minutes, boardingDepartureAt)`. |
| BR-HOLD-03 | A hold blocks other bookings until `paymentGraceUntil`. |
| BR-HOLD-04 | At `now >= paymentGraceUntil`, the hold stops blocking, even if the cleanup job has not run. |
| BR-HOLD-05 | A user may have at most **one active hold** at a time. |
| BR-HOLD-06 | An active hold is a `pending_payment` booking whose `paymentGraceUntil > now`. |
| BR-HOLD-07 | Creating a second booking while a hold is active returns `409 ACTIVE_HOLD_EXISTS`. |
| BR-HOLD-08 | An expired hold is reclaimable immediately; the user does not need to wait for cron. |
| BR-HOLD-09 | A payment that succeeds at or after `paymentGraceUntil` is **never** confirmed. It is marked `flagged` for manual resolution. |
| BR-HOLD-10 | A payment that succeeds after the seats were reallocated is **never** confirmed; it is `flagged`. |
| BR-HOLD-11 | Cancelling a pending booking releases its seats and clears the hold slot. |
| BR-HOLD-12 | The expiry job marks `pending_payment → expired`, releases allocations, and clears the hold slot. |
| BR-HOLD-13 | Hold and grace durations are fixed for the MVP; changing them requires a deployment and affects only new bookings. |

Timeline:

```text
t+0:00   booking created        seats held
t+10:00  holdExpiresAt          still blocked during grace
t+12:00  paymentGraceUntil      seats free; payment no longer confirmable
```

---

## 7. Booking lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending_payment: POST /bookings
    pending_payment --> confirmed: verified payment before grace
    pending_payment --> expired: grace elapsed / cron
    pending_payment --> cancelled: owner cancels
    confirmed --> cancelled: owner/staff/system cancels
    expired --> [*]
    cancelled --> [*]
```

| From | To | Trigger | Guards |
|---|---|---|---|
| — | `pending_payment` | Create booking | Verified user, no active hold, schedule open, seats available |
| `pending_payment` | `confirmed` | Payment IPN/reconciliation | Valid payment, before grace, allocations still held |
| `pending_payment` | `expired` | Expiry job / lazy check | `now >= paymentGraceUntil` |
| `pending_payment` | `cancelled` | Owner cancels | Before departure |
| `confirmed` | `cancelled` | Owner/staff/system | Before departure; reason for staff/system |
| `expired` | — | Terminal | — |
| `cancelled` | — | Terminal | — |

Rules:

| ID | Rule |
|---|---|
| BR-BOOK-01 | A booking has 1–4 passengers. |
| BR-BOOK-02 | Each passenger has name (1–100 chars), age (1–120), and gender (`male`, `female`, `other`). |
| BR-BOOK-03 | The booking owner must have a verified email. |
| BR-BOOK-04 | A booking references exactly one schedule and one contiguous segment. |
| BR-BOOK-05 | The booking snapshots the journey, fare, and passenger/seat assignments. |
| BR-BOOK-06 | PNR is 10 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, generated with a cryptographically secure RNG, and unique forever. |
| BR-BOOK-07 | Booking creation is idempotent via `Idempotency-Key`. |
| BR-BOOK-08 | No booking modification after creation; cancel and rebook. |
| BR-BOOK-09 | A booking is visible only to its owner and authorized staff. |
| BR-BOOK-10 | Booking creation fails if the schedule is cancelled or the 5-minute cutoff has passed. |
| BR-BOOK-11 | A user may hold only one pending booking, but may own any number of confirmed/cancelled bookings. |
| BR-BOOK-12 | Past confirmed bookings remain `confirmed`; they are not auto-completed. Reports use departure time. |

---

## 8. Payment rules

| ID | Rule |
|---|---|
| BR-PAY-01 | The only payment method is SSLCOMMERZ hosted checkout. |
| BR-PAY-02 | The payment amount must equal `booking.totalMinor`. |
| BR-PAY-03 | Currency must be BDT. |
| BR-PAY-04 | A payment session can be created only for an owned `pending_payment` booking before `paymentGraceUntil`. |
| BR-PAY-05 | `tran_id` is unique per attempt and is the idempotency key with the provider. |
| BR-PAY-06 | A payment is confirmed only after server-side validation with SSLCOMMERZ. |
| BR-PAY-07 | The browser redirect (`success`/`fail`/`cancel`) never changes booking state. |
| BR-PAY-08 | A duplicate IPN is ignored idempotently. |
| BR-PAY-09 | A second successful payment for the same booking is `flagged`; it is not applied and not auto-refunded. |
| BR-PAY-10 | A successful payment for an expired/cancelled booking is `flagged`; the booking is not revived. |
| BR-PAY-11 | Amount/currency mismatch is `flagged` and triggers a security alert. |
| BR-PAY-12 | No card, wallet, or bank credentials are stored by RTBS. |
| BR-PAY-13 | There are no partial payments, cash payments, or offline payment confirmation by staff. |
| BR-PAY-14 | Failed/abandoned checkout leaves the booking pending until expiry. |
| BR-PAY-15 | The payment provider is never called inside a database transaction. |
| BR-PAY-16 | A payment is never confirmed after departure. |

### 8.1 Payment statuses

```text
initiated → pending → succeeded
                    → failed
                    → cancelled
                    → flagged   (paid but not confirmable, or duplicate)
```

`flagged` is terminal for automation; an admin resolves it offline.

---

## 9. Cancellation rules

| ID | Rule |
|---|---|
| BR-CANCEL-01 | A passenger may cancel their own `pending_payment` or `confirmed` booking before boarding-station departure. |
| BR-CANCEL-02 | Cancellation releases all seats for the booking immediately. |
| BR-CANCEL-03 | For a confirmed booking, **no money is returned**; the fare is forfeited. A pending hold has no payment to return. |
| BR-CANCEL-04 | For a confirmed (paid) booking, the UI must display a clear no-refund warning before the user confirms cancellation. Cancelling a pending hold shows “no payment was taken” instead. |
| BR-CANCEL-05 | Cancellation is full-booking only; partial passenger cancellation is not supported. |
| BR-CANCEL-06 | Cancellation is idempotent; repeating it returns the current cancelled state. |
| BR-CANCEL-07 | At or after boarding-station departure, cancellation is rejected (`409 BOOKING_NOT_CANCELLABLE`). |
| BR-CANCEL-08 | Staff cancellation requires a reason and is audited. |
| BR-CANCEL-09 | Staff cannot cancel a booking after boarding-station departure. |
| BR-CANCEL-10 | A cancelled booking remains visible to its owner and staff for 1 year. |
| BR-CANCEL-11 | No-shows are not cancellable and receive no money back. |
| BR-CANCEL-12 | Cancellation never creates a refund record, refund job, or provider refund call. |
| BR-CANCEL-13 | Cancelling a paid booking does not change the payment status; it stays `succeeded`. |
| BR-CANCEL-14 | Revenue reporting counts the payment, not the cancellation. |

### 9.1 Schedule cancellation

| ID | Rule |
|---|---|
| BR-SCHED-01 | Admin or the owning Train Operator may cancel a `scheduled` schedule with a reason. |
| BR-SCHED-02 | Cancellation is allowed until the schedule's origin departure. |
| BR-SCHED-03 | All `confirmed` and `pending_payment` bookings on the schedule are cancelled. |
| BR-SCHED-04 | Seats are released. |
| BR-SCHED-05 | **No refunds are issued.** |
| BR-SCHED-06 | Affected passengers receive a cancellation email. |
| BR-SCHED-07 | A payment that arrives after schedule cancellation is `flagged` for manual resolution. |
| BR-SCHED-08 | The fan-out runs through `job_outbox` in batches so the request stays within serverless limits. |
| BR-SCHED-09 | Schedule cancellation is idempotent. |
| BR-SCHED-10 | A cancelled schedule cannot be reopened; create a new schedule for the same date. The partial unique index only blocks active (`scheduled`/`completed`) schedules. |

> **Operational note:** cancelling a schedule without refunding passengers is a serious customer-protection risk. The MVP records the decision and requires manual offline handling; legal review is required before launch (D-30).

---

## 10. Roles and permissions

| Capability | Passenger | Train Operator | Admin |
|---|---|---|---|
| Search trips | ✅ | ✅ | ✅ |
| Book/pay | ✅ | ✅ | ✅ |
| View own bookings | ✅ | ✅ | ✅ |
| Cancel own booking | ✅ | ✅ | ✅ |
| Look up any booking by PNR | ❌ | ✅ (own trains) | ✅ |
| Manage stations | ❌ | Read | ✅ |
| Manage trains | ❌ | Own trains | ✅ |
| Manage routes | ❌ | Own trains | ✅ |
| Manage schedules | ❌ | Own trains | ✅ |
| Cancel schedules | ❌ | Own trains | ✅ |
| Manage users/roles | ❌ | ❌ | ✅ |
| Sales/occupancy reports | ❌ | Own trains | ✅ |
| View audit logs | ❌ | ❌ | ✅ |
| Resolve flagged payments | ❌ | ❌ | ✅ |

Rules:

| ID | Rule |
|---|---|
| BR-ROLE-01 | Roles are `passenger`, `train_operator`, `admin`. |
| BR-ROLE-02 | A user has exactly one role. |
| BR-ROLE-03 | Ownership is checked on every staff request, not just the role. |
| BR-ROLE-04 | Staff accounts are password-only in MVP (D-19); they must use 12+ character passwords and are rate-limited/locked out. |
| BR-ROLE-05 | Role changes are admin-only and audited. |
| BR-ROLE-06 | Suspended users cannot log in or book; existing bookings remain valid. |
| BR-ROLE-07 | Staff PNR lookups are audited with actor, time, and reason. |
| BR-ROLE-08 | Admin cannot delete financial records; only anonymise after retention. |
| BR-ROLE-09 | Promoting a passenger to staff sets `mustResetPassword`, revokes sessions, and requires a 12+ character password before login. |
| BR-ROLE-10 | Staff booking/PNR views require a reason (`X-Audit-Reason`) and are audited. |
| BR-ROLE-11 | The system must retain at least one active `admin`; the last admin cannot be demoted or suspended. |
| BR-ROLE-12 | Only Admin may assign or reassign a train's `operatorUserId`; an Operator cannot transfer ownership. |

---

## 11. Reporting rules

| ID | Rule |
|---|---|
| BR-REP-01 | Sales = sum of `succeeded` payment amounts in the date range. |
| BR-REP-02 | Because there are no refunds, cancelled bookings remain in sales. |
| BR-REP-03 | Sales can be grouped by day, train, or route. |
| BR-REP-04 | Occupancy is calculated per schedule: `occupiedSeatSegments / capacitySeatSegments`. |
| BR-REP-05 | `capacitySeatSegments = seats × (stopCount − 1)`. |
| BR-REP-06 | `occupiedSeatSegments = Σ (toSeq − fromSeq)` over confirmed bookings. |
| BR-REP-07 | Train Operators see only their own trains. |
| BR-REP-08 | Reports are read-only and never mutate bookings. |
| BR-REP-09 | Report dates use `Asia/Dhaka`. |
| BR-REP-10 | CSV export is deferred; MVP returns JSON. |

---

## 12. Data retention and privacy

| ID | Rule |
|---|---|
| BR-DATA-01 | Bookings, payments, and audit logs are retained for **1 year**, then anonymised/deleted. |
| BR-DATA-02 | Seat documents are deleted 30 days after departure. |
| BR-DATA-03 | Refresh tokens expire after 30 days; verification tokens after 24 hours; reset tokens after 30 minutes. |
| BR-DATA-04 | Idempotency keys expire after 24 hours. |
| BR-DATA-05 | Email/job outbox records expire 30 days after creation. |
| BR-DATA-06 | PII is minimised: no card data, no national ID, no passport data. |
| BR-DATA-07 | Logs must not contain passwords, tokens, full phone numbers, or full email addresses. |
| BR-DATA-08 | Anonymisation removes passenger names and contact details but keeps amounts/status for reconciliation. |
| BR-DATA-09 | Account deletion removes credentials and PII within 30 days, except records under retention. |
| BR-DATA-10 | Legal/tax review of the 1-year retention and no-refund policy is required before launch (D-30). |

---

## 13. Configuration defaults

| Key | Value | Changeable |
|---|---|---|
| `holdMinutes` | 10 | No (locked MVP) |
| `graceMinutes` | 2 | No (locked MVP) |
| `maxPassengers` | 4 | No (locked MVP) |
| `bookingCutoffMinutes` | 5 | No (locked MVP) |
| `maxActiveHolds` | 1 | No (locked MVP) |
| `currency` | BDT | No |
| `pnrLength` | 10 | No |
| `pnrAlphabet` | `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` | No |

All values are fixed for the MVP. Changing any of them requires a deployment; existing bookings keep their snapshotted deadlines.

---

## 14. Decision log

| ID | Decision | Status |
|---|---|---|
| D-01 | Bangladesh, BDT, no VAT | Locked |
| D-02 | SSLCOMMERZ, all methods | Locked |
| D-03 | No refunds; cancel before departure | Locked |
| D-04 | Auto-assign + optional seat map | Locked |
| D-05 | Max 4 passengers; all pay and sit | Locked |
| D-06 | No classes; flat fare per route; no fee | Locked |
| D-07 | 10 min hold + 2 min grace; 1 active hold | Locked |
| D-08 | Email/password; staff password-only | Locked |
| D-09 | Roles: passenger, train_operator, admin; single operator | Locked |
| D-10 | ~500 concurrent, ~20 bookings/min | Locked |
| D-11 | Next.js + Express on Vercel; Atlas; Vercel Cron | Locked |
| D-12 | Email only | Locked |
| D-13 | General pool; no waitlist/RAC/quota | Locked |
| D-14 | Separate bookings only | Locked |
| D-15 | 1-year retention | Locked |
| D-16 | Booking closes 5 min before departure | Locked |
| D-17 | PNR lookup owner-only | Locked |
| D-18 | Sales + occupancy reports | Locked |
| D-19 | Staff MFA | Deferred |
| D-20 | Refund engine | Deferred |
| D-21 | SMS/WhatsApp | Deferred |
| D-22 | Waitlist/quotas | Deferred |
| D-23 | Multi-leg/round-trip | Deferred |
| D-24 | Multi-operator marketplace | Deferred |
| D-25 | PDF/QR ticket | Deferred |
| D-26 | Seat position preference | Best-effort |
| D-27 | Additional payment providers | Deferred |
| D-28 | Email provider | Deferred; isolated adapter required |
| D-29 | Dedicated worker | Deferred |
| D-30 | Legal/tax review | Required before launch |

---

*End of Business Rules. Revision 2 reflects the locked MVP. No application code has been written.*
