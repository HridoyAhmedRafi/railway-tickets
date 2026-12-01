# RTBS API Error Specification

## 1. Error envelope

All machine-readable errors use:

```json
{
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "message": "One or more selected seats are no longer available.",
    "details": {
      "seatIds": ["66f2...", "66f3..."]
    },
    "requestId": "req_01J..."
  }
}
```

Validation errors use structured field details:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": {
      "fields": [
        { "path": "passengers", "message": "Must contain 1 to 4 passengers." }
      ]
    },
    "requestId": "req_01J..."
  }
}
```

Rules:

- `details` is optional and must not contain passwords, tokens, secrets, full card data, or complete PII.
- `requestId` is always present.
- `X-Request-Id` is echoed if supplied and otherwise generated.
- Error messages are stable enough for client handling; detailed diagnostics go only to structured logs.
- HTML and provider redirect responses are outside this JSON envelope.

## 2. HTTP status mapping

| Status | Meaning |
|---:|---|
| 200 | Successful read or idempotent mutation |
| 201 | Booking created |
| 202 | Internal background work accepted |
| 204 | Logout or operation with no body |
| 400 | Validation or malformed provider payload |
| 401 | Missing or invalid authentication |
| 403 | Authenticated caller lacks role, ownership, verification, or reset-completion state |
| 404 | Missing or caller-invisible resource |
| 409 | State or inventory conflict |
| 423 | Account temporarily locked |
| 429 | Rate limit exceeded |
| 500 | Unexpected server failure |
| 502 | Payment or external provider operation unavailable |
| 503 | Database or mandatory dependency unavailable |

## 3. Error codes

| Code | HTTP | Notes |
|---|---:|---|
| `VALIDATION_ERROR` | 400 | Zod or path/query validation failure |
| `UNAUTHENTICATED` | 401 | Missing/invalid session or access credential |
| `INVALID_CREDENTIALS` | 401 | Wrong email/password |
| `EMAIL_NOT_VERIFIED` | 403 | Booking requires verified email |
| `PASSWORD_RESET_REQUIRED` | 403 | Staff promotion requires password reset |
| `AUDIT_REASON_REQUIRED` | 400 | Missing `X-Audit-Reason` |
| `ACCOUNT_LOCKED` | 423 | Login lockout active |
| `FORBIDDEN` | 403 | Role/ownership denied |
| `NOT_FOUND` | 404 | Resource absent or hidden |
| `ACTIVE_HOLD_EXISTS` | 409 | One active hold already belongs to user |
| `SEAT_UNAVAILABLE` | 409 | Selected seat cannot block requested segment |
| `BOOKING_CLOSED` | 409 | Five-minute boarding cutoff passed |
| `BOOKING_EXPIRED` | 409 | Hold/grace elapsed |
| `BOOKING_NOT_CANCELLABLE` | 409 | Wrong status or departure reached |
| `SCHEDULE_CANCELLED` | 409 | Target schedule is cancelled |
| `PAYMENT_ALREADY_SUCCEEDED` | 409 | Re-attempted payment for confirmed booking |
| `PAYMENT_PROVIDER_UNAVAILABLE` | 502 | SSLCOMMERZ init or validation failure |
| `IDEMPOTENCY_KEY_REUSED` | 409 | Same key, different payload |
| `IDEMPOTENCY_IN_PROGRESS` | 409 | Concurrent replay while original runs |
| `RATE_LIMITED` | 429 | Include `Retry-After` |
| `INTERNAL_ERROR` | 500 | Unexpected server failure |
| `DATABASE_UNAVAILABLE` | 503 | MongoDB unavailable |
| `CRON_UNAUTHORIZED` | 401 | Invalid cron credential |

## 4. Zod validation mapping

Zod validation occurs before authentication-sensitive work where possible, but authentication and authorization are not replaced by validation:

- Object ID strings: 24-character lowercase or valid MongoDB hex ObjectId representation.
- Station code: uppercase 2–8 characters.
- PNR: exactly 10 uppercase allowed characters.
- Passenger name: 1–100 characters after trim.
- Age: integer 1–120.
- Gender: `male`, `female`, or `other`.
- Passenger array: 1–4 entries.
- Segment: `fromSeq < toSeq`.
- Money: integer 1–10,000,000 per passenger.
- Audit reason: 10–500 characters.
- Staff cancellation reason: 10–500 characters.
- Search date: `YYYY-MM-DD`.
- Unknown properties: stripped or rejected according to the endpoint contract; role, amount, and fare fields are never accepted from clients.
- Pagination limit: 1–100; default 20.
- Sort fields: allowlisted only.

## 5. Pagination

Cursor pagination uses opaque MongoDB-cursor strings:

```json
{
  "data": [],
  "nextCursor": "..."
}
```

- `limit` default is 20 and maximum is 100.
- `nextCursor` is `null` on the final page.
- Cursor data must not expose raw MongoDB internals or make PNR/user enumeration easier.
- Cursor fields and sort directions are allowlisted per endpoint.

## 6. Security response behavior

- Unknown or unauthorized PNR/booking lookup: `404 NOT_FOUND`.
- Registration and forgot-password responses: generic to prevent enumeration.
- Login errors: `401 INVALID_CREDENTIALS` or `423 ACCOUNT_LOCKED`; no user enumeration.
- Provider callback unknown `tran_id`: store evidence as orphan and return `200 OK`.
- Provider callback malformed payload: `400 VALIDATION_ERROR`.
- Staff PII response: audit access and avoid extra fields outside the documented DTO.
