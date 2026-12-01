# RTBS Use Cases

Use cases trace directly to [USER-FLOWS.md](../01-product/USER-FLOWS.md), [PRD.md](../00-governance/PRD.md), and [BUSINESS-RULES.md](../00-governance/BUSINESS-RULES.md). “Server” means Express API; “DB” means MongoDB Atlas.

## UC-01 Register and verify email

- **Actor:** Passenger
- **Preconditions:** Public registration endpoint is available.
- **Main flow:** Enter details -> validate -> create Better Auth account -> queue verification email -> open link -> verify token -> allow login.
- **Alternative flows:** Existing email -> generic response; expired token -> resend; repeated verification -> no duplicate side effect.
- **Postconditions:** Account exists with `passenger` role, active status, and verified state where successful.
- **Negative scenarios:** Invalid password/email/phone, common password, expired/used token, unknown reset email.

## UC-02 Authenticate and manage account

- **Actor:** Passenger, Train Operator, Admin
- **Preconditions:** Account exists and is active.
- **Main flow:** Login -> verify credentials -> return secure session -> refresh/rotate -> update profile/password -> logout.
- **Alternative flows:** Forgot/reset password, staff reset required, account lockout, session reuse detection.
- **Postconditions:** Session state matches Better Auth lifecycle; password reset and role/status changes revoke applicable sessions.
- **Negative scenarios:** Suspended user, wrong password, invalid refresh, stale CSRF, 5 failures in 15 minutes.

## UC-03 Manage stations and trains

- **Actor:** Admin, Train Operator
- **Preconditions:** Caller is active and authorized.
- **Main flow:** Create/list/update catalog records -> enforce ownership/uniqueness -> audit staff changes.
- **Alternative flows:** Operator lists/updates own trains; Admin reassigns ownership; inactive/dependent records are blocked.
- **Postconditions:** Catalog state is valid and auditable.
- **Negative scenarios:** Duplicate code/number, cross-owner edit, last admin constraints, deleting records with future dependencies.

## UC-04 Create route and publish schedule

- **Actor:** Admin, Train Operator
- **Preconditions:** Owned train and active stations exist.
- **Main flow:** Create draft route -> validate ordered stops/fare -> publish immutable version -> create schedule -> generate seats.
- **Alternative flows:** Edit draft, republish through a new route version, replace a cancelled schedule.
- **Postconditions:** Published route snapshot and schedule-specific seat inventory exist atomically.
- **Negative scenarios:** Unordered/duplicate stops, zero fare, published route edit, duplicate active schedule, unpublished route, past date.

## UC-05 Cancel or complete a schedule

- **Actor:** Admin, Train Operator
- **Preconditions:** Caller owns/has authority over the schedule.
- **Main flow:** Cancel schedule -> cancel confirmed/pending bookings -> release seats -> outbox emails -> mark schedule cancelled.
- **Alternative flows:** Repeated cancellation is idempotent; completed schedule is read-only.
- **Postconditions:** Schedule cancelled, affected bookings cancelled, seats released, emails queued, no refunds.
- **Negative scenarios:** Cancellation after origin departure, unauthorized operator, duplicate fan-out, outbox failure.

## UC-06 Search trips

- **Actor:** Passenger or public visitor
- **Preconditions:** Station catalog and schedules exist.
- **Main flow:** Submit origin/destination/date/passenger count -> validate segment -> calculate server-side availability -> return trips.
- **Alternative flows:** Unknown station, no trips, sold-out party size, past date, cutoff-closed trip.
- **Postconditions:** Search response reflects server-time and segment-specific blocking allocations.
- **Negative scenarios:** Invalid stop order, 5 passengers, stale availability, database/API failure.

## UC-07 View seat map

- **Actor:** Passenger or public visitor
- **Preconditions:** Schedule is active and valid segment is supplied.
- **Main flow:** Load seat map -> receive no-PII availability state -> select seats -> revalidate at booking.
- **Alternative flows:** Different passengers receive map; no seat choice -> auto-assign.
- **Postconditions:** UI selection is advisory only; DB remains authoritative.
- **Negative scenarios:** Cancelled schedule, invalid segment, duplicate/foreign seat selection, seat conflict at submit.

## UC-08 Create booking hold

- **Actor:** Verified passenger
- **Preconditions:** Active verified email, schedule open, cutoff not reached, no active hold.
- **Main flow:** Submit passengers/segment/optional seat IDs -> server computes fare -> transaction allocates seats and creates pending booking -> generate PNR.
- **Alternative flows:** Auto-assign, replay stored idempotent response, resume/cancel existing hold.
- **Postconditions:** 1-4 confirmed passenger records and held allocations exist for the same transaction.
- **Negative scenarios:** Active hold, unavailable/overlapping seat, transaction abort, duplicate idempotency key, 5-minute cutoff.

## UC-09 Create and manage payment session

- **Actor:** Owner passenger
- **Preconditions:** Pending booking exists and is before `paymentGraceUntil`.
- **Main flow:** Reuse/create provider session for server-computed amount -> receive hosted checkout URL -> redirect browser to provider.
- **Alternative flows:** Existing session reuse, fail/cancel result, reconciliation, retry before grace.
- **Postconditions:** Payment attempt is initiated/pending; booking remains pending until authoritative payment.
- **Negative scenarios:** Booking expired/cancelled/paid, amount mismatch, provider unavailable, duplicate session.

## UC-10 Process SSLCOMMERZ IPN

- **Actor:** SSLCOMMERZ callback
- **Preconditions:** Callback includes provider transaction identifiers.
- **Main flow:** Deduplicate event -> validate with server-side provider validation -> compare amount/currency/tranId -> atomically confirm or record status.
- **Alternative flows:** Duplicate IPN, unknown tranId, failed/cancelled payment, reconciliation.
- **Postconditions:** Payment event is retained; booking/payment state is internally consistent.
- **Negative scenarios:** Forged IPN, wrong amount/currency, late payment, duplicate success, seats reallocated, invalid booking state.

## UC-11 Cancel booking

- **Actor:** Passenger; optionally Admin/Train Operator
- **Preconditions:** Pending or confirmed booking belongs to actor/scoped staff and is before boarding departure.
- **Main flow:** Confirm no-refund/pending notice -> atomically cancel booking and release allocations -> queue email and audit if staff.
- **Alternative flows:** Repeated cancellation returns cancelled state; pending cancellation has no payment/refund.
- **Postconditions:** Booking cancelled, seats released; succeeded payment remains succeeded.
- **Negative scenarios:** After departure, wrong status, unauthorized staff, staff missing reason, duplicate request.

## UC-12 Look up and manage bookings

- **Actor:** Passenger, staff
- **Preconditions:** Actor authenticated; staff has ownership scope and audit reason.
- **Main flow:** Search/list/detail by PNR/email/date/status -> authorize server-side -> audit PII view -> return allowed data.
- **Alternative flows:** Passenger owns booking, Admin views platform-wide, Operator sees only own trains.
- **Postconditions:** Query and PII access are audited where required.
- **Negative scenarios:** Enumeration, missing reason, cross-owner PNR, unknown PNR, suspended caller.

## UC-13 Report, audit, reconcile, and release

- **Actors:** Admin, Train Operator, internal cron
- **Preconditions:** Authorized caller or valid cron secret; source records exist.
- **Main flow:** Expire holds, send outbox emails, reconcile payments, complete schedules, generate reports, audit actions.
- **Alternative flows:** Cron unavailable but lazy expiry remains authoritative; bounded batches retry later.
- **Postconditions:** Operational state converges toward invariants and reports reflect source records.
- **Negative scenarios:** Partial batch, duplicate cron, stale data, provider outage, report scope escape.
