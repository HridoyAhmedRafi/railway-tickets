# API Specification

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Related:** [PRD](../00-governance/PRD.md) · [Architecture](../02-architecture/ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [User Flows](../01-product/USER-FLOWS.md) · [Security](../05-quality/SECURITY.md) · [Edge Cases](../01-product/EDGE-CASES.md) · [Roadmap](../06-execution/ROADMAP.md) · [Testing](../05-quality/TESTING.md) · [Project Reference](../00-governance/PROJECT_REFERENCE.md)

---

## 0. Architecture and stack alignment

The REST contract is implementation-language neutral. Zod schemas, JSON bodies, and this OpenAPI document are the authoritative runtime/API boundaries.

The approved documents are not yet consistent on the backend language:

- [PROJECT_REFERENCE.md](../00-governance/PROJECT_REFERENCE.md), [PRD.md](../00-governance/PRD.md), [SYSTEM-ARCHITECTURE.md](../02-architecture/SYSTEM-ARCHITECTURE.md), and [ARCHITECTURE.md](../02-architecture/ARCHITECTURE.md) say JavaScript.
- [DATABASE.md](../03-database/DATABASE.md) and [TECH-STACK.md](../02-architecture/TECH-STACK.md) recommend TypeScript.

This specification therefore does not select either language. The implementation decision must be resolved before implementation; it does not alter endpoint names, validation, roles, or business behavior.

### API modules

| Module | Responsibility |
|---|---|
| Authentication | Better Auth registration, verification, login, refresh, logout, password reset, and profile |
| Users | Passenger/staff profile and current-user operations |
| Stations | Public and admin station catalog |
| Trains | Train and coach-template management |
| Routes | Draft, publish, and immutable route-version management |
| Schedules | Schedule lifecycle, seat generation, cancellation, and completion |
| Coaches and Seats | Schedule seat identity and seat-map inventory |
| Train Search | Origin/destination/date trip discovery |
| Seat Availability | Segment-aware availability and seat-map reads |
| Bookings | Idempotent holds, PNR, passenger snapshots, owner/staff reads, cancellation |
| Payments | Server-priced sessions, SSLCOMMERZ initiation, IPN validation, payment reconciliation |
| Cancellations | Passenger/staff/schedule cancellation; no refunds |
| Notifications | Email outbox, confirmation, and cancellation messages |
| Admin | Users, roles, statuses, payments, reports, settings, and audit logs |
| Staff verification | PNR lookup, booking view/cancel, and staff ownership checks |
| Internal operations | Bounded cron jobs for expiry, email, reconciliation, and schedule cancellation |

Modules with no approved MVP endpoint: refunds, fare classes, VAT, waitlists, quota, RAC, multi-leg trips, round trips, SMS/WhatsApp, and PDF/QR ticketing.

## 1. Conventions

| Item | Rule |
|---|---|
| Base path | `/api/v1` |
| Transport | HTTPS only; JSON unless noted |
| Auth | Better Auth session cookie or `Authorization: Bearer <accessToken>` when bearer mode is configured. The interim Express API instead requires `x-rtbs-actor: <token>` on every protected route (see 2.0) |
| Refresh | Better Auth-managed HttpOnly session cookie |
| IDs | ObjectId strings |
| Money | Integer poisha + `currency: "BDT"` |
| Timestamps | ISO 8601 UTC |
| Dates | `YYYY-MM-DD` in `Asia/Dhaka` for `serviceDate` |
| Idempotency | `Idempotency-Key` header on booking creation and payment-session creation |
| Request ID | `X-Request-Id` echoed; generated if absent |
| Audit reason | Staff PII views require `X-Audit-Reason: <10–500 chars>` |
| Pagination | Cursor-based: `?limit=20&cursor=...` |
| API docs | OpenAPI 3.1 generated from Zod schemas |

### 1.1 Error envelope

```json
{
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "message": "One or more selected seats are no longer available.",
    "details": { "seatIds": ["66f1..."] },
    "requestId": "req_01J..."
  }
}
```

### 1.2 Error codes

| Code | HTTP | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Invalid body/query/path |
| `UNAUTHENTICATED` | 401 | Missing/invalid access token |
| `INVALID_CREDENTIALS` | 401 | Wrong email/password |
| `EMAIL_NOT_VERIFIED` | 403 | Verify email before booking |
| `PASSWORD_RESET_REQUIRED` | 403 | Staff promotion requires a 12+ character password reset |
| `AUDIT_REASON_REQUIRED` | 400 | Staff PII view is missing `X-Audit-Reason` |
| `ACCOUNT_LOCKED` | 423 | Too many failed logins |
| `FORBIDDEN` | 403 | Role/ownership check failed |
| `NOT_FOUND` | 404 | Resource missing or not visible to caller |
| `ACTIVE_HOLD_EXISTS` | 409 | User already has a pending booking |
| `SEAT_UNAVAILABLE` | 409 | Seat taken for the requested segment |
| `BOOKING_CLOSED` | 409 | Within 5 minutes of departure |
| `BOOKING_EXPIRED` | 409 | Hold/grace elapsed |
| `BOOKING_NOT_CANCELLABLE` | 409 | Wrong status or after departure |
| `SCHEDULE_CANCELLED` | 409 | Schedule is cancelled |
| `PAYMENT_ALREADY_SUCCEEDED` | 409 | Booking already paid |
| `PAYMENT_PROVIDER_UNAVAILABLE` | 502 | SSLCOMMERZ init/validation failed |
| `IDEMPOTENCY_KEY_REUSED` | 409 | Same key, different request body |
| `IDEMPOTENCY_IN_PROGRESS` | 409 | Original request still running |
| `RATE_LIMITED` | 429 | Limit exceeded; see `Retry-After` |
| `INTERNAL_ERROR` | 500 | Unexpected failure |

Validation details use field paths:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": {
      "fields": [
        { "path": "passengers", "message": "Must contain between 1 and 4 passengers." }
      ]
    },
    "requestId": "req_01J..."
  }
}
```

### 1.3 Status codes

| Code | Used for |
|---|---|
| `200` | Successful read/update |
| `201` | Booking created |
| `202` | Accepted background work (schedule cancellation) |
| `204` | Logout |
| `400` | Validation |
| `401` | Auth |
| `403` | Role/ownership/verification |
| `404` | Missing |
| `409` | State conflict |
| `423` | Locked account |
| `429` | Rate limit |
| `500` | Unexpected |
| `502` | Payment provider |
| `503` | Database unavailable |

### 1.4 Health

`GET /health` (unauthenticated) returns:

```json
{ "status": "ok", "db": "ok", "version": "2026.11.29" }
```

`503` if the MongoDB ping fails. Used by Vercel and uptime monitoring.

---

## 2. Authentication

> **Interim API boundary (implemented).** Better Auth still owns registration, verification, login, and sessions in the web app at `/api/auth/*`; the Express API has no session cookie support. The web server is the only API client. After Better Auth validates the session, the web server mints a short-lived (120 s) HMAC-SHA256 token with `API_INTERNAL_SECRET` and sends it as `x-rtbs-actor: <base64url-payload>.<signature>`. The payload is `{ userId, email, role, aud: "rtbs-api", iat, exp }`. The API verifies the signature, audience, and expiry, then attaches the actor to the request. It never reads an identity or role from a request body or query string. Missing, malformed, tampered, or expired tokens return `401 UNAUTHENTICATED` (`401 SESSION_EXPIRED` when only the expiry failed); a valid token with the wrong role returns `403 FORBIDDEN`. Both apps must set the same `API_INTERNAL_SECRET` (32+ characters). The documented `Authorization: Bearer` contract below is the target state and is not implemented.

Public reads: `GET /trains`, `GET /trains/{id}`, and `GET /availability/*`. Payment callbacks (`POST /payments/success|fail|cancel|ipn`) are unauthenticated by design and are validated against SSLCOMMERZ. Every other route requires the actor token; `GET/POST/PATCH/DELETE /trains` mutations require `admin` or `train_operator`, `/admin/users*` and `GET /payments` require `admin`, `/stats/overview` requires `admin` or `train_operator`, `/bookings*` requires sign-in, `POST /bookings` and `POST /payments/init` require `passenger`, `GET /bookings/all` requires `admin` or `train_operator` (operators see only their own trains), and `GET /bookings/train/{trainId}` requires `admin` or the operator that created the train.

### 2.1 Register

`POST /auth/register`

```json
{
  "name": "Rahim Uddin",
  "email": "rahim@example.com",
  "phone": "+8801712345678",
  "password": "correct horse battery staple"
}
```

`201`:

```json
{
  "user": {
    "id": "66f1...",
    "name": "Rahim Uddin",
    "email": "rahim@example.com",
    "phone": "+8801712345678",
    "role": "passenger",
    "emailVerified": false
  }
}
```

- Password: 8–128 characters; checked against a common-password blocklist.
- Email is unique (case-insensitive).
- A verification email is queued; registration does not log the user in.

### 2.2 Verify email

`POST /auth/verify-email`

```json
{ "token": "single-use-token" }
```

`200`:

```json
{ "verified": true }
```

### 2.3 Resend verification

`POST /auth/resend-verification`

```json
{ "email": "rahim@example.com" }
```

Always returns `202` to avoid account enumeration.

### 2.4 Login

`POST /auth/login`

```json
{ "email": "rahim@example.com", "password": "correct horse battery staple" }
```

`200`:

```json
{
  "accessToken": "eyJ...",
  "expiresIn": 900,
  "user": {
    "id": "66f1...",
    "name": "Rahim Uddin",
    "email": "rahim@example.com",
    "role": "passenger",
    "emailVerified": true
  }
}
```

Sets Better Auth-managed secure session cookies. The implementation must preserve the passenger/session lifetime and **8-hour absolute staff lifetime** at the `/api/v1/auth` base path. CSRF/origin protection is required for cookie-based refresh/logout behavior.

`423 ACCOUNT_LOCKED` after 5 failed attempts within 15 minutes; lockout 15 minutes.

If `mustResetPassword` is true (a passenger promoted to staff), login returns `403 PASSWORD_RESET_REQUIRED` and no tokens. The user must complete the emailed reset with a 12+ character password.

### 2.5 Refresh

`POST /auth/refresh`

Headers: Better Auth-required CSRF/origin headers for cookie-based refresh.

`200`: Better Auth rotates or renews the secure session and returns the approved access credential if configured. Staff sessions have an 8-hour absolute lifetime. Reuse or invalidation of an old session returns `401` and applies Better Auth session-family security rules.

### 2.6 Logout

`POST /auth/logout`

Requires Better Auth CSRF/origin protection where applicable; revokes the current Better Auth session and clears cookies. `204`.

### 2.7 Forgot / reset password

`POST /auth/forgot-password` → `{ "email": "..." }` → always `202`.

`POST /auth/reset-password`

```json
{ "token": "single-use-token", "password": "new password" }
```

`200`; revokes all refresh families for the user. Staff accounts must set a 12+ character password; passengers 8+.

### 2.8 Profile

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/auth/me` | Any | Current user |
| `PATCH` | `/auth/me` | Any | Update name/phone |
| `PATCH` | `/auth/me/password` | Any | Change password (current password required) |

---

## 3. Public search

### 3.1 Search trips

`GET /trips/search?from=DHK&to=CTG&date=2026-12-01&passengers=2`

| Param | Required | Notes |
|---|---|---|
| `from` | Yes | Station code |
| `to` | Yes | Station code, must be after `from` on the route |
| `date` | Yes | `YYYY-MM-DD` (Asia/Dhaka); matches the schedule's origin service date |
| `passengers` | No | 1–4; default 1 |

`200`:

```json
{
  "query": {
    "from": { "code": "DHK", "name": "Dhaka", "seq": 0 },
    "to": { "code": "CTG", "name": "Chattogram", "seq": 2 },
    "date": "2026-12-01",
    "passengers": 2
  },
  "trips": [
    {
      "scheduleId": "66f1...",
      "train": { "number": "701", "name": "Subarna Express" },
      "departureAt": "2026-12-01T06:00:00.000Z",
      "arrivalAt": "2026-12-01T09:30:00.000Z",
      "durationMinutes": 210,
      "farePerPassengerMinor": 120000,
      "currency": "BDT",
      "availableSeats": 42
    }
  ]
}
```

- `availableSeats` is the number of seats free for the **whole requested segment**.
- `departureAt` / `arrivalAt` are the **boarding station** and **destination station** times, not the train's origin/final times.
- No passenger identities or booking IDs are exposed.

### 3.2 Trip detail

`GET /trips/{scheduleId}?from=DHK&to=CTG`

Returns the trip, route stops, coach layout summary, and availability. `404` if the schedule is not `scheduled` or the segment is invalid.

### 3.3 Seat map

`GET /trips/{scheduleId}/seat-map?from=DHK&to=CTG`

```json
{
  "scheduleId": "66f1...",
  "fromSeq": 0,
  "toSeq": 2,
  "farePerPassengerMinor": 120000,
  "coaches": [
    {
      "code": "A",
      "rows": 18,
      "columns": 4,
      "seats": [
        { "seatId": "66f2...", "seatNumber": "1", "row": 1, "column": 1, "position": "window", "available": true },
        { "seatId": "66f3...", "seatNumber": "2", "row": 1, "column": 2, "position": "aisle", "available": false }
      ]
    }
  ]
}
```

Availability is computed for `[fromSeq, toSeq)` and reflects held-but-not-expired and confirmed allocations.

---

## 4. Bookings

### 4.1 Create booking

`POST /bookings`

Headers: `Authorization`, `Idempotency-Key: <uuid>`.

```json
{
  "scheduleId": "66f1...",
  "fromSeq": 0,
  "toSeq": 2,
  "passengers": [
    { "name": "Rahim Uddin", "age": 34, "gender": "male" },
    { "name": "Ayesha Uddin", "age": 30, "gender": "female" }
  ],
  "seatSelection": { "mode": "auto", "positionPreference": "window" }
}
```

Specific seats:

```json
{
  "seatSelection": { "mode": "specific", "seats": ["66f2...", "66f3..."] }
}
```

Rules:

- 1–4 passengers; each passenger needs name, age 1–120, gender.
- `fromSeq < toSeq`; both stops exist on the schedule snapshot.
- `journey.departureAt` / `arrivalAt` are the boarding/destination times.
- Booking closes 5 minutes before **boarding-station** departure.
- User must be verified and have no other active hold.
- All-or-nothing allocation.

`201`:

```json
{
  "id": "66f9...",
  "pnr": "K7M2Q9X4T8",
  "status": "pending_payment",
  "holdExpiresAt": "2026-12-01T05:50:00.000Z",
  "paymentGraceUntil": "2026-12-01T05:52:00.000Z",
  "journey": {
    "fromSeq": 0,
    "toSeq": 2,
    "fromStation": { "code": "DHK", "name": "Dhaka" },
    "toStation": { "code": "CTG", "name": "Chattogram" },
    "departureAt": "2026-12-01T06:00:00.000Z",
    "arrivalAt": "2026-12-01T09:30:00.000Z",
    "serviceDate": "2026-12-01"
  },
  "passengers": [
    { "passengerId": "3c2a...", "name": "Rahim Uddin", "age": 34, "gender": "male", "seat": { "coachCode": "A", "seatNumber": "12" } },
    { "passengerId": "3c2b...", "name": "Ayesha Uddin", "age": 30, "gender": "female", "seat": { "coachCode": "A", "seatNumber": "13" } }
  ],
  "farePerPassengerMinor": 120000,
  "passengerCount": 2,
  "totalMinor": 240000,
  "currency": "BDT",
  "createdAt": "2026-12-01T05:40:00.000Z"
}
```

Errors: `409 ACTIVE_HOLD_EXISTS`, `409 SEAT_UNAVAILABLE`, `409 BOOKING_CLOSED`, `403 EMAIL_NOT_VERIFIED`.

**Current build note.** Until schedules, segment inventory, and seat allocation exist, the implemented `POST /api/v1/bookings` accepts `{ trainId, journeyDate, passengers }` with the caller identified only by the `x-rtbs-actor` token (see 2.0); any `actor` field in the body is ignored. It requires a `passenger` account (`403 FORBIDDEN` otherwise), derives the journey from the train's `origin`/`destination`, snapshots the train's BDT fare, and stores the booking as `pending_payment` — the documented unpaid state — with a 10-minute hold and 12-minute grace. It creates no seat allocations and accepts no payment. The web booking form calls it through a server action, and the API derives the actor from the Better Auth session, then redirects to `/payment/{id}`; the payment page reloads the booking through the interim `GET /bookings/{id}` below. When the passenger already holds an unpaid booking, the booking page links to that booking's payment page instead of showing the form, and a blocked submission (`409 ACTIVE_HOLD_EXISTS`) redirects there too. The target contract above (schedule, segment, seat selection, `Authorization`) replaces this shape when those modules land.

### 4.2 List my bookings

`GET /bookings?limit=20&cursor=...&status=confirmed`

`200`:

```json
{
  "data": [
    {
      "id": "66f9...",
      "pnr": "K7M2Q9X4T8",
      "status": "confirmed",
      "journey": { "fromStation": { "code": "DHK" }, "toStation": { "code": "CTG" }, "departureAt": "2026-12-01T06:00:00.000Z" },
      "totalMinor": 240000,
      "currency": "BDT",
      "createdAt": "2026-12-01T05:40:00.000Z"
    }
  ],
  "nextCursor": null
}
```

**Current build note.** The interim `GET /api/v1/bookings` returns the caller's `x-rtbs-actor` identity's bookings as the same summary as `GET /bookings/{id}`, newest first, one page at a time; a `?userId=` query parameter is no longer accepted. It reads `?page=` (default `1`) and `?pageSize=` (default `5`, maximum `50`) and responds `{ data: [...], meta: { page, pageSize, total, totalPages } }`; invalid values return `400 VALIDATION_ERROR`. The page rows and the matching row count are read in one `$facet` aggregation, so a page costs a single MongoDB round trip instead of `countDocuments` + `find`; `GET /bookings/all` uses the same helper. There is no `Authorization` header, cursor pagination, or status filter yet. The passenger console's My bookings page calls it through the web app and shows each booking's status, route, date, PNR, passengers, fare, and a page control; unpaid bookings link to the payment page. A separate interim `GET /api/v1/bookings/all` pages every booking the caller's role may see (same page parameters and response shape) for the staff Bookings console: `admin` gets the whole platform, while `train_operator` gets bookings on trains whose `createdByUserId` is the caller; `passenger` gets `403`. Another interim `GET /api/v1/bookings/train/{trainId}` returns every booking stored for one train from the `bookings` collection only (newest first, same summary), without reading the user collection; it requires `admin`, or a `train_operator` who created that train (`404` otherwise), and the admin/operator train Tickets page renders it as a table. The `X-Audit-Reason` requirement is still missing.

### 4.3 Get booking

`GET /bookings/{id}`

Owner or staff. Staff access requires `X-Audit-Reason` and is audited. Returns the full booking plus payment summary.

```json
{
  "id": "66f9...",
  "pnr": "K7M2Q9X4T8",
  "status": "confirmed",
  "journey": { "...": "..." },
  "passengers": [ { "...": "..." } ],
  "farePerPassengerMinor": 120000,
  "passengerCount": 2,
  "totalMinor": 240000,
  "currency": "BDT",
  "holdExpiresAt": "2026-12-01T05:50:00.000Z",
  "paymentGraceUntil": "2026-12-01T05:52:00.000Z",
  "confirmedAt": "2026-12-01T05:44:00.000Z",
  "cancelledAt": null,
  "payment": {
    "id": "66fa...",
    "status": "succeeded",
    "amountMinor": 240000,
    "paidAt": "2026-12-01T05:44:00.000Z"
  }
}
```

**Current build note.** The interim `GET /api/v1/bookings/{id}` returns the same summary as `POST /bookings` for the booking's owner, taken from `x-rtbs-actor` (`?userId=` is no longer accepted). A booking that does not exist or belongs to another account returns `404`, so ids cannot be probed. There is no `Authorization` header or payment summary yet.

The interim `GET /api/v1/bookings/active` returns the caller's single open unpaid booking as the same summary, or `null` when none is open. It backs the booking page's "continue to payment" resume state; a booking is open while `status` is `pending_payment` and `paymentGraceUntil` is in the future.

### 4.4 Get booking by PNR

`GET /bookings/by-pnr/{pnr}`

Owner login required (D-17). Staff with `booking:read` may look up any PNR with `X-Audit-Reason`; the lookup is audited.

- `404` if the PNR does not exist **or** the caller is not the owner/staff. This avoids enumeration.

### 4.5 Create payment session

`POST /bookings/{id}/payment-session`

Headers: `Authorization`, `Idempotency-Key: <uuid>`.

No body.

`200`:

```json
{
  "paymentId": "66fa...",
  "gatewayUrl": "https://sandbox.sslcommerz.com/gwprocess/v4/api.php?....",
  "expiresAt": "2026-12-01T05:52:00.000Z"
}
```

Rules:

- Booking must be `pending_payment`, owned by the caller, and before `paymentGraceUntil`.
- If an unexpired session exists, return it (same `gatewayUrl`).
- If `now >= paymentGraceUntil`, return `409 BOOKING_EXPIRED`.
- Amount is server-side `totalMinor`.

**Current build note.** The interim `POST /payments/init` accepts `{ bookingId }` from the payment page's server action, requires a `passenger` actor token, requires a non-empty string, and loads that booking from MongoDB (`404` if the id is invalid or unknown). The caller must own the booking; another account's booking also returns `404` so ids cannot be probed. The booking must still be payable: `pending_payment` with `paymentGraceUntil` in the future (`409 BOOKING_NOT_PAYABLE` otherwise), and no payment for it may already be `paid` (`409 PAYMENT_ALREADY_SUCCEEDED`). `total_amount` is the booking's stored `totalMinor / 100` (BDT), never a client value, and `tran_id` is generated per call as `RTBS-<last 6 of trainId>-<base36 time>-<uuid>` (≤64 characters) so repeat attempts are distinct. The booking id is also sent to the gateway as `value_a`. The response is `{ success, bookingId, tranId, totalAmount, url, apiResponse }`. The `Payment Now` button calls it through the web server action and redirects the browser to the returned `url`. The gateway returns by POSTing to the API's `/payments/success`, `/payments/fail`, or `/payments/cancel` handlers, which redirect to the matching web `/payment/*` pages and are unauthenticated by design. The success handler reads `val_id`, validates it with the SSLCOMMERZ validation API, and only when the result is `VALID`/`VALIDATED` with a matching amount and currency does it change the booking identified by `value_a` from `pending_payment` to `payment_confirmed`; if the booking is cancelled/expired or validation fails, it redirects to the client failure page without changing state. `/init` now persists each attempt as an `initiated` payment keyed by `tran_id` before calling the gateway and stores the gateway URL; `/success` marks the matching payment `paid` with the validation evidence, and `/fail`/`/cancel` mark the attempt failed/cancelled. Fail and cancel never change booking state. IPN handling and duplicate/late-payment flagging are still missing. When `sslcommerz-lts` returns a `FetchError` instead of throwing (for example `connect ETIMEDOUT`), `/init` records the transport message, logs it, and returns `502 PAYMENT_GATEWAY_UNREACHABLE` with "The payment gateway is unreachable right now."; a response without `GatewayPageURL` keeps returning `502 PAYMENT_GATEWAY_ERROR` and now records the gateway's `failedreason` on the attempt. These interim codes are more specific than the documented `PAYMENT_PROVIDER_UNAVAILABLE`. The target contract above is unchanged.

### 4.6 Cancel booking

`POST /bookings/{id}/cancel`

```json
{ "reason": "Change of plan" }
```

`200`:

```json
{
  "id": "66f9...",
  "pnr": "K7M2Q9X4T8",
  "status": "cancelled",
  "cancelledAt": "2026-12-01T05:45:00.000Z",
  "refund": null
}
```

Rules:

- Owner may cancel `pending_payment` or `confirmed` before boarding-station departure.
- Seats are released immediately.
- **No refund is issued** (D-03). The response includes `"refund": null` for clarity.
- Idempotent: cancelling an already cancelled booking returns `200` with the current state.
- `409 BOOKING_NOT_CANCELLABLE` at or after boarding-station departure.

### 4.7 Ticket

`GET /bookings/{id}/ticket`

Returns `text/html` (printable ticket) for confirmed/cancelled bookings owned by the caller. Optional PDF/QR is deferred (D-25). Includes PNR, journey, passengers, seats, and a “No refund on cancellation” notice.

---

## 5. Webhooks and redirects

### 5.1 IPN

`POST /webhooks/sslcommerz/ipn`

Content type: `application/x-www-form-urlencoded`.

Fields include `tran_id`, `val_id`, `amount`, `currency`, `status`, `store_id`, `verify_sign`, `verify_key`, `bank_tran_id`, `card_type`.

Processing:

1. Parse and store a redacted event (dedupe on `eventKey`).
2. Call the SSLCOMMERZ validation API with `val_id`.
3. Verify `tran_id`, `amount`, `currency`, and status against the payment record.
4. Confirm or flag in a transaction.
5. Respond `200` with `OK`.

Invalid payload/validation → `400`. Unknown `tran_id` → store `orphan`, respond `200` (to stop retries), alert admin.

### 5.2 Browser redirects

| Method | Path | Behaviour |
|---|---|---|
| `GET/POST` | `/webhooks/sslcommerz/success` | Redirect to web `/bookings/{id}?payment=success` |
| `GET/POST` | `/webhooks/sslcommerz/fail` | Redirect to web `/bookings/{id}?payment=fail` |
| `GET/POST` | `/webhooks/sslcommerz/cancel` | Redirect to web `/bookings/{id}?payment=cancel` |

Redirect endpoints map `tran_id` to the booking and **never** change booking state. Only the IPN/reconciliation does.

---

## 6. Admin and Train Operator

Role rules:

- `admin`: all endpoints.
- `train_operator`: catalog/schedules/reports only for trains where `operatorUserId = caller.id`; can look up and cancel bookings on those trains.
- `passenger`: none of these endpoints.

### 6.1 Stations

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/admin/stations` | Admin, Operator | List/search |
| `POST` | `/admin/stations` | Admin | Create |
| `GET` | `/admin/stations/{id}` | Admin, Operator | Detail |
| `PATCH` | `/admin/stations/{id}` | Admin | Update |
| `DELETE` | `/admin/stations/{id}` | Admin | Deactivate (soft) |

Create body:

```json
{ "code": "DHK", "name": "Dhaka", "city": "Dhaka", "timezone": "Asia/Dhaka" }
```

### 6.2 Trains

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/trains` | Admin, Operator; public read for trip search | List; filter by route with `?origin=&destination=` and by bookable service date with `?date=`. An Operator lists the trains they created via `GET /trains/mine` |
| `POST` | `/trains` | Admin, Operator | Create; the creator is recorded from the signed-in account |
| `GET` | `/trains/{id}` | Admin, Operator (own) | Detail |
| `PATCH` | `/trains/{id}` | Admin, Operator (own) | Update train profile |
| `DELETE` | `/trains/{id}` | Admin, Operator (own) | Delete when there are no confirmed seats |

Create/update body:

```json
{
  "trainNumber": "EX-101",
  "name": "Dhaka Express",
  "origin": "Dhaka",
  "destination": "Chattogram",
  "departureTime": "08:30",
  "arrivalTime": "17:45",
  "timezone": "Asia/Dhaka",
  "fare": { "amountMinor": 85000, "currency": "BDT" },
  "capacity": 100
}
```

- `number` mirrors `trainNumber`; `trainNumber` is normalized to uppercase and must be unique.
- `GET /trains?origin=Dhaka&destination=Chattogram` returns only trains on that route. Matching is exact on the stored station name, case-insensitive, and results are sorted by `departureTime`. The passenger search page uses this route-filtered list until `GET /trips/search` (`/trips/search?from=DHK&to=CTG&date=…&passengers=…`) is implemented.
- Adding `&date=2026-12-05` keeps only trains whose 5-minute-pre-departure booking cutoff has not passed for that service date, so search never offers a train that can no longer be booked. An invalid `date` returns `400 VALIDATION_ERROR`.
- Public train reads are cached for 30 seconds inside the API process (`apps/api/src/lib/ttl-cache.ts`) and answered with `Cache-Control: public, max-age=30, stale-while-revalidate=30`. The key is the normalized origin/destination/date triple, so a repeated search costs no MongoDB round trip; `GET /trains/{id}` caches per train id. Because the `date` cutoff depends on the wall clock, a cached page can still list a train for up to 30 s after its cutoff, which matches what the header advertises. Create, update, and delete clear every train key, so a staff edit is visible immediately. `GET /trains/mine` is per-account and always sent `Cache-Control: private, no-store`; it is never cached.
- `createdByUserId` and `createdByEmail` are set server-side on create and returned in every response. Clients cannot set or change them.
- An Operator may list, update, and delete only trains whose `createdByUserId` matches their account. Admin may manage all trains.
- `operatorUserId` is set to the creating operator for operator-created trains and to `null` for admin-created trains until an admin assigns it.
- `capacity` is an integer from 1 to 1000. The API derives a default single-coach template so `capacity` equals the sum of `coachTemplates[].seatCount`.
- `confirmedCount` is server-maintained and is not accepted from clients. `DELETE` returns `409 CONFLICT` when the train has confirmed seats.
- Actor provenance: the web server mints the `x-rtbs-actor` token after Better Auth validates the session (see 2.0). The API verifies it and rejects browser-supplied `actor`, `createdByUserId`, or `?userId=` input; direct unauthenticated API calls return `401`.

The implementation mounts these routes at `/api/v1/trains`; the earlier `/admin/trains` path in this section was not used.

### 6.3 Routes

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/admin/routes?trainId=` | Admin, Operator (own) | List |
| `POST` | `/admin/routes` | Admin, Operator (own train) | Create draft |
| `GET` | `/admin/routes/{id}` | Admin, Operator (own) | Detail |
| `PATCH` | `/admin/routes/{id}` | Admin, Operator (own) | Edit draft only |
| `POST` | `/admin/routes/{id}/publish` | Admin, Operator (own) | Publish immutable version |

```json
{
  "trainId": "66f1...",
  "code": "SUBARNA-DHK-CTG",
  "name": "Dhaka–Chattogram",
  "stops": [
    { "stationId": "66a1...", "offsetMinutes": 0, "distanceKm": 0 },
    { "stationId": "66a2...", "offsetMinutes": 90, "distanceKm": 120 },
    { "stationId": "66a3...", "offsetMinutes": 300, "distanceKm": 320 }
  ],
  "fareMinor": 120000
}
```

Validation:

- At least 2 stops; `offsetMinutes` strictly increasing; first offset 0.
- `fareMinor` is an integer from 1 to 10,000,000 poisha.
- Published routes cannot be edited; create a new version.

### 6.4 Schedules

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/admin/schedules?date=&trainId=` | Admin, Operator (own) | List |
| `POST` | `/admin/schedules` | Admin, Operator (own train) | Create + generate seats |
| `GET` | `/admin/schedules/{id}` | Admin, Operator (own) | Detail |
| `PATCH` | `/admin/schedules/{id}` | Admin, Operator (own) | Update before any booking |
| `POST` | `/admin/schedules/{id}/cancel` | Admin, Operator (own) | Cancel + fan out |
| `GET` | `/admin/schedules/{id}/seats` | Admin, Operator (own) | Seat/occupancy view |

Create:

```json
{
  "trainId": "66f1...",
  "routeId": "66b1...",
  "serviceDate": "2026-12-01",
  "departureTime": "06:00"
}
```

- `departureTime` is the **origin** departure in local `Asia/Dhaka`; the server stores UTC and derives segment times from the route offsets.
- Generates one `seats` document per seat from the train's coach templates.
- `409` if an active (`scheduled`/`completed`) schedule already exists for that train/date. A cancelled schedule does not block a replacement.

Cancel:

```json
{ "reason": "Flooding on the line" }
```

`202`:

```json
{
  "scheduleId": "66c1...",
  "status": "cancelled",
  "affectedBookings": 37,
  "jobId": "66d1..."
}
```

The response is immediate; affected bookings are cancelled by the `process-schedule-cancellations` cron. **No refunds.** Schedule cancellation is allowed until the origin departure.

### 6.5 Bookings and users

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/admin/bookings?pnr=&email=&date=&status=` | Admin, Operator | Search (operator scoped; requires `X-Audit-Reason`) |
| `GET` | `/admin/bookings/{id}` | Admin, Operator | Detail (requires `X-Audit-Reason`; audited) |
| `POST` | `/admin/bookings/{id}/cancel` | Admin, Operator (own train) | Cancel with reason |
| `GET` | `/admin/users?role=&status=` | Admin | List users |
| `PATCH` | `/admin/users/{id}/role` | Admin | Change role |
| `PATCH` | `/admin/users/{id}/status` | Admin | Suspend/reactivate |

Staff cancellation body: `{ "reason": "Operational cancellation" }` (10–500 characters). Every staff booking view or mutation writes an `audit_logs` record with actor, reason, and request ID. Missing `X-Audit-Reason` returns `400 AUDIT_REASON_REQUIRED`.

Role change body: `{ "role": "train_operator" }`. Status body: `{ "status": "suspended" }`.

Promoting a passenger to `train_operator` or `admin`:
- sets `mustResetPassword = true`;
- revokes all Better Auth sessions;
- queues a password-reset email;
- blocks login with `403 PASSWORD_RESET_REQUIRED` until a 12+ character password is set.

Demoting a staff member to `passenger` revokes their sessions immediately. The last active `admin` cannot be demoted or suspended (`409`).

### 6.6 Payments

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/admin/payments?status=&from=&to=` | Admin | List/filter |
| `GET` | `/admin/payments/{id}` | Admin | Detail |
| `PATCH` | `/admin/payments/{id}/note` | Admin | Add resolution note / mark resolved |

`PATCH` body: `{ "note": "Settled via bank transfer ref 123", "resolved": true }` (note 10–500 characters). `flagged` payments are resolved **offline** (bank transfer, manual adjustment). The API never calls a refund endpoint.

### 6.7 Reports

`GET /admin/reports/sales?from=2026-11-01&to=2026-11-30&trainId=&groupBy=day`

```json
{
  "range": { "from": "2026-11-01", "to": "2026-11-30" },
  "currency": "BDT",
  "totals": { "bookings": 412, "passengers": 806, "grossMinor": 96720000 },
  "series": [
    { "date": "2026-11-01", "bookings": 14, "passengers": 27, "grossMinor": 3240000 }
  ]
}
```

- Sales are based on **succeeded payments**, not booking status. Because there are no refunds, cancelled bookings still count as revenue.
- `train_operator` is scoped to owned trains.

`GET /admin/reports/occupancy?date=2026-12-01&trainId=`

```json
{
  "date": "2026-12-01",
  "currency": "BDT",
  "schedules": [
    {
      "scheduleId": "66c1...",
      "train": { "number": "701", "name": "Subarna Express" },
      "capacitySeatSegments": 2160,
      "occupiedSeatSegments": 1440,
      "loadFactor": 0.6667,
      "confirmedBookings": 96,
      "passengers": 180
    }
  ]
}
```

- `capacitySeatSegments = seats × (stops − 1)`.
- `occupiedSeatSegments = Σ (toSeq − fromSeq)` over confirmed bookings.
- `loadFactor` is rounded to 4 decimals.

**Current build note.** The admin and operator dashboards read an interim `GET /api/v1/stats/overview`. It requires an `admin` or `train_operator` actor token: admin gets the platform scope and an operator is scoped to the trains they created, derived from the token rather than a `?createdByUserId=` query. It aggregates in MongoDB instead of loading collections into the app: bookings are grouped by effective status and by Dhaka day for the last seven days, trains are summed by capacity, and users are counted by role (admin scope only). Response: `{ scope, totals: { bookings, confirmedBookings, confirmedPassengers, confirmedRevenueMinor, currency }, statusCounts, last7Days, fleet: { trains, capacity, confirmedSeats, utilizationPercent }, accounts? }`. Unpaid bookings past `paymentGraceUntil` are reported as `expired`, and `payment_confirmed`/`confirmed` are both reported as `confirmed` until the status naming is reconciled.

### 6.8 Audit logs

`GET /admin/audit-logs?actorId=&entityType=&entityId=&from=&to=`

Admin only. Read-only, paginated.

### 6.9 Settings

`GET /admin/settings`

Admin only. Returns the seeded operational constants:

```json
{
  "holdMinutes": 10,
  "graceMinutes": 2,
  "maxPassengers": 4,
  "bookingCutoffMinutes": 5,
  "maxActiveHolds": 1,
  "currency": "BDT"
}
```

These values are **fixed for the MVP** (D-05, D-07, D-16). The document is seeded at deploy time and is read-only at runtime; changing a value requires a deployment. A runtime settings editor is out of scope.

---

## 7. Internal cron endpoints

All require `Authorization: Bearer ${CRON_SECRET}`. They are not part of the public API and are excluded from CORS.

| Method | Path | Work |
|---|---|---|
| `GET` | `/internal/cron/expire-holds` | Expire stale pending bookings |
| `GET` | `/internal/cron/send-emails` | Send due outbox emails |
| `GET` | `/internal/cron/reconcile-payments` | Validate pending payments |
| `GET` | `/internal/cron/process-schedule-cancellations` | Cancel affected bookings in batches |
| `GET` | `/internal/cron/complete-schedules` | Mark past schedules `completed` |

Response:

```json
{ "processed": 12, "failed": 0, "durationMs": 830 }
```

Each endpoint is idempotent and processes a bounded batch. A `200` with `failed > 0` is possible; the next run retries.

---

## 8. Idempotency

Required on:

- `POST /bookings`
- `POST /bookings/{id}/payment-session`

Rules:

- Key: client-generated UUID, 8–128 characters.
- Scope: per user.
- First request stores `requestHash` and the response.
- Replay with the same body returns the stored response and status.
- Replay with a different body returns `409 IDEMPOTENCY_KEY_REUSED`.
- Concurrent replay returns `409 IDEMPOTENCY_IN_PROGRESS` with `Retry-After: 1`.
- Records expire after 24 hours.

Cancellation is naturally idempotent and does not require the header.

---

## 9. Rate limits

Limits are per IP unless stated; backed by Upstash Redis. Auth and payment endpoints fail closed if Redis is unavailable.

| Scope | Limit |
|---|---|
| `POST /auth/login` | 5/min/IP and 5/15 min/account |
| `POST /auth/register` | 3/hour/IP |
| `POST /auth/forgot-password` | 3/hour/email + 10/hour/IP |
| `GET /trips/search` | 60/min/IP |
| `GET /trips/{id}/seat-map` | 60/min/IP |
| `POST /bookings` | 10/min/user |
| `POST /bookings/{id}/payment-session` | 5/min/user |
| `POST /bookings/{id}/cancel` | 5/min/user |
| `POST /webhooks/sslcommerz/ipn` | 120/min/IP |
| Staff PNR/booking lookups | 60/hour/user |
| Admin endpoints | 120/min/user |
| Cron endpoints | 10/min/IP + secret |

`429` includes `Retry-After` and `X-RateLimit-*` headers.

---

## 10. Caching and headers

- `GET /trips/search` and seat maps: `Cache-Control: no-store` (availability is live).
- `GET /trains` and `GET /trains/{id}`: `Cache-Control: public, max-age=30, stale-while-revalidate=30`, backed by a 30 s in-process TTL cache (`apps/api/src/lib/ttl-cache.ts`); train mutations invalidate it immediately. `GET /trains/mine` is `private, no-store`.
- Every API response is compressed when the client accepts it: brotli first, then gzip, then deflate, with `Vary: Accept-Encoding`. Implemented with Node's built-in `zlib` in `apps/api/src/middleware/compress.ts` (the `compression` package is not a dependency). Bodies under 1 KiB, body-less statuses (`204`, `304`), and `HEAD` stay uncompressed, and a compressor failure falls back to the identity body. Measured 2026-12-13: `GET /trains` 9537 B → 1153 B with brotli (12.1%) or 1283 B with gzip (13.5%).
- Static assets: immutable, hashed filenames.
- Security headers: HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, CSP on the web app.
- CORS: allow only `WEB_ORIGIN`; credentials enabled for auth routes. Allowed headers: `Authorization`, `Content-Type`, `Idempotency-Key`, `X-CSRF-Token`, `X-Audit-Reason`, `X-Request-Id`.

---

## 11. OpenAPI

The API publishes an OpenAPI 3.1 document at `GET /api/v1/openapi.json` (non-production) generated from the same Zod schemas used for runtime validation. This keeps docs and validation from drifting.

---

*End of API Specification. Revision 2 reflects the locked MVP. No application code has been written.*
