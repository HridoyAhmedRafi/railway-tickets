# RTBS API Endpoint Inventory

> Base path: `/api/v1`
>
> This inventory is the operational endpoint list. Detailed validation is in [API.md](API.md), errors in [API-ERRORS.md](API-ERRORS.md), and machine-readable contracts in [openapi.yaml](openapi.yaml).

## Conventions

- IDs are MongoDB `ObjectId` strings.
- `Authorization: Bearer` or a Better Auth secure session cookie may authenticate a request, according to the pinned Better Auth configuration.
- `X-Request-Id` is echoed or generated.
- `Idempotency-Key` is required for booking creation and payment-session creation.
- `X-Audit-Reason` is required for staff PII or PNR views and staff booking mutations.
- Staff ownership is checked after role authorization.
- All reads of availability and prices are server-calculated.
- The public browser redirect endpoints never mutate state.

## Authentication and current user

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| POST | `/auth/register` | Public | — | Register passenger |
| POST | `/auth/verify-email` | Public | — | Verify email with single-use token |
| POST | `/auth/resend-verification` | Public | — | Request verification email; generic response |
| POST | `/auth/login` | Public | — | Authenticate |
| POST | `/auth/refresh` | Better Auth session | Any | Rotate session |
| POST | `/auth/logout` | Better Auth session | Any | Revoke current session |
| POST | `/auth/forgot-password` | Public | — | Send generic password-reset response |
| POST | `/auth/reset-password` | Public | — | Reset password and revoke sessions |
| GET | `/auth/me` | Yes | Any | Current profile |
| PATCH | `/auth/me` | Yes | Any | Update name/phone |
| PATCH | `/auth/me/password` | Yes | Any | Change password |

## Search and availability

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/trips/search` | Optional | Public/Any | Segment-aware trip search |
| GET | `/trips/{scheduleId}` | Optional | Public/Any | Trip detail for one segment |
| GET | `/trips/{scheduleId}/seat-map` | Optional | Public/Any | Segment-aware seat map |

## Passenger bookings

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| POST | `/bookings` | Yes | Any verified | Create hold; `Idempotency-Key` required |
| GET | `/bookings` | Yes | Passenger/Staff | List current user's bookings |
| GET | `/bookings/{id}` | Yes | Owner/Admin/own-train Operator | Booking detail |
| GET | `/bookings/by-pnr/{pnr}` | Yes | Owner/Admin/own-train Operator | PNR lookup |
| POST | `/bookings/{id}/payment-session` | Yes | Owner | Create/reuse SSLCOMMERZ session |
| POST | `/bookings/{id}/cancel` | Yes | Owner/Admin/own-train Operator | Cancel with no refund |
| GET | `/bookings/{id}/ticket` | Yes | Owner/Staff | Printable HTML ticket |

## Payments and provider callbacks

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| POST | `/webhooks/sslcommerz/ipn` | Provider callback | Provider | Validate and apply/reject payment |
| GET/POST | `/webhooks/sslcommerz/success` | Public redirect | — | Informational redirect only |
| GET/POST | `/webhooks/sslcommerz/fail` | Public redirect | — | Informational redirect only |
| GET/POST | `/webhooks/sslcommerz/cancel` | Public redirect | — | Informational redirect only |

## Stations

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/admin/stations` | Yes | Admin/Train Operator | List/search |
| POST | `/admin/stations` | Yes | Admin | Create |
| GET | `/admin/stations/{id}` | Yes | Admin/Train Operator | Detail |
| PATCH | `/admin/stations/{id}` | Yes | Admin | Update |
| DELETE | `/admin/stations/{id}` | Yes | Admin | Soft deactivate |

## Trains

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/admin/trains` | Yes | Admin/Train Operator (scoped) | List |
| POST | `/admin/trains` | Yes | Admin | Create |
| GET | `/admin/trains/{id}` | Yes | Admin/own-train Operator | Detail |
| PATCH | `/admin/trains/{id}` | Yes | Admin/own-train Operator | Update name/coaches; ownership Admin-only |

## Routes

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/admin/routes` | Yes | Admin/own-train Operator | List |
| POST | `/admin/routes` | Yes | Admin/own-train Operator | Create draft |
| GET | `/admin/routes/{id}` | Yes | Admin/own-train Operator | Detail |
| PATCH | `/admin/routes/{id}` | Yes | Admin/own-train Operator | Edit draft only |
| POST | `/admin/routes/{id}/publish` | Yes | Admin/own-train Operator | Publish immutable version |

## Schedules and seats

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/admin/schedules` | Yes | Admin/own-train Operator | List |
| POST | `/admin/schedules` | Yes | Admin/own-train Operator | Create and generate seats |
| GET | `/admin/schedules/{id}` | Yes | Admin/own-train Operator | Detail |
| PATCH | `/admin/schedules/{id}` | Yes | Admin/own-train Operator | Update before bookings |
| POST | `/admin/schedules/{id}/cancel` | Yes | Admin/own-train Operator | Cancel and queue fan-out |
| GET | `/admin/schedules/{id}/seats` | Yes | Admin/own-train Operator | Seat inventory view |

## Staff booking and user administration

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/admin/bookings` | Yes | Admin/own-train Operator | Search PNR/email/date/status |
| GET | `/admin/bookings/{id}` | Yes | Admin/own-train Operator | Audited detail |
| POST | `/admin/bookings/{id}/cancel` | Yes | Admin/own-train Operator | Staff cancellation with reason |
| GET | `/admin/users` | Yes | Admin | List users |
| PATCH | `/admin/users/{id}/role` | Yes | Admin | Change role |
| PATCH | `/admin/users/{id}/status` | Yes | Admin | Suspend/reactivate |

## Payments, reports, audit, and settings

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/admin/payments` | Yes | Admin | List/filter |
| GET | `/admin/payments/{id}` | Yes | Admin | Detail |
| PATCH | `/admin/payments/{id}/note` | Yes | Admin | Offline resolution note |
| GET | `/admin/reports/sales` | Yes | Admin/own-train Operator | Sales report |
| GET | `/admin/reports/occupancy` | Yes | Admin/own-train Operator | Occupancy report |
| GET | `/admin/audit-logs` | Yes | Admin | Read audit logs |
| GET | `/admin/settings` | Yes | Admin | Read fixed MVP settings |

## Internal cron endpoints

| Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/internal/cron/expire-holds` | `CRON_SECRET` | Internal | Expire holds, reconcile seat allocations |
| GET | `/internal/cron/send-emails` | `CRON_SECRET` | Internal | Send bounded email outbox batch |
| GET | `/internal/cron/reconcile-payments` | `CRON_SECRET` | Internal | Validate pending payments |
| GET | `/internal/cron/process-schedule-cancellations` | `CRON_SECRET` | Internal | Process schedule-cancellation jobs |
| GET | `/internal/cron/complete-schedules` | `CRON_SECRET` | Internal | Mark past schedules completed |

**Endpoint count:** 62 operations, including health? [API.md](API.md) defines `GET /health` separately. The inventory above contains 61 operations under `/api/v1`; `GET /health` brings the total to 62.
