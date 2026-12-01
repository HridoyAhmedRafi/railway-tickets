# Product Requirements Document (PRD)

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Related:** [Architecture](../02-architecture/ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Business Rules](BUSINESS-RULES.md) · [User Flows](../01-product/USER-FLOWS.md) · [Security](../05-quality/SECURITY.md) · [Edge Cases](../01-product/EDGE-CASES.md) · [Roadmap](../06-execution/ROADMAP.md) · [Testing](../05-quality/TESTING.md) · [Project Reference](PROJECT_REFERENCE.md)

---

## 1. Summary

RTBS is a web-based railway ticket booking system for a **single railway operator in Bangladesh**. Passengers search trips, select or auto-assign seats, pay in **BDT via SSLCOMMERZ**, and receive a PNR. Staff manage trains, routes, schedules, seats, bookings, and reports.

The MVP is deliberately small: **no fare classes, no VAT, no service fee, no refunds, no waitlist/quotas**. The hard invariant remains: **a seat may be sold for non-overlapping journey segments, but never twice for the same segment**.

---

## 2. Roles

| Role | Description | Main capabilities |
|---|---|---|
| **Passenger** | Registered traveller | Search, book, pay, view/cancel own bookings |
| **Train Operator** | Internal staff managing assigned trains | Manage own trains, coach templates, routes, and schedules; view generated seats, bookings, and sales/occupancy for own trains; cancel own schedules |
| **Admin** | Platform owner | Full access: users, train assignments, catalog, schedules, bookings, settings, reports, audit |

Single-operator model: all trains belong to the railway; Train Operator is a scoped internal role, not a separate business tenant. Admin can manage everything.

---

## 3. Scope

### MVP
1. Email/password registration, verification, login, refresh, logout, password reset.
2. Admin management of stations; Admin/Train Operator management of trains, routes, schedules, coach templates, and generated seats.
3. Trip search by origin, destination, and date; segment-aware availability.
4. Booking for **1–4 passengers**; auto-assign or optional seat map; 10-minute hold; 1 active hold per user.
5. Flat fare per route in BDT; no tax, no service fee, no discounts.
6. SSLCOMMERZ hosted checkout (cards, bKash, Nagad, other enabled methods).
7. Payment confirmation via verified SSLCOMMERZ IPN/webhook; PNR issuance.
8. Cancellation before departure with **no refund**; seats released.
9. Email confirmation/cancellation notices.
10. Admin/Train Operator sales and occupancy reports.
11. Audit log for staff and money/seat actions.
12. Responsive, accessible passenger UI.

### Out of scope
- Refunds, refund policy, partial cancellation, cancellation fees.
- Fare classes, quotas, waitlist, RAC, Tatkal.
- VAT/tax calculation.
- Service/platform fees, promo codes, dynamic pricing, loyalty.
- Multi-leg connections, round-trip bundling, group/charter bookings.
- SMS/WhatsApp notifications.
- Native apps, offline ticketing, train GPS tracking.
- Multi-operator marketplace settlement.
- Microservices.

---

## 4. Functional requirements

### Auth
| ID | Requirement |
|---|---|
| FR-AUTH-01 | Register with name, email, phone, password; verify email before booking. |
| FR-AUTH-02 | Login with email/password through Better Auth; preserve short-lived access/session credentials and secure rotating session behavior. |
| FR-AUTH-03 | Password reset via single-use email token; revoke sessions on reset. |
| FR-AUTH-04 | Profile view/update (name, phone). |
| FR-AUTH-05 | Staff accounts are password-only (no MFA), use 12+ character passwords, and are rate-limited, lockout-protected, and audited. Promotion to staff forces a password reset. |

### Catalog & schedules
| ID | Requirement |
|---|---|
| FR-CAT-01 | Admin creates stations with unique codes and timezones; staff can read them. |
| FR-CAT-02 | Create trains with number, name, coach templates, and owning operator. |
| FR-CAT-03 | Create versioned routes with ordered stops, offsets, distances, and a flat BDT fare. |
| FR-CAT-04 | Publish schedules for a train/date; generate coaches, seats, and inventory. |
| FR-CAT-05 | Cancel a schedule; affected bookings are cancelled (no refund) and passengers notified. |
| FR-CAT-06 | Train Operators can only manage trains/routes/schedules they own; Admin can manage all. |

### Search & booking
| ID | Requirement |
|---|---|
| FR-SEARCH-01 | Search by origin, destination, date; show times, duration, flat fare, availability. |
| FR-SEARCH-02 | Availability is segment-aware for the requested `[fromSeq,toSeq)`. |
| FR-BOOK-01 | Book 1–4 passengers; every passenger occupies a seat and pays the flat fare. |
| FR-BOOK-02 | Auto-assign seats by default; optional seat map for specific seats. |
| FR-BOOK-03 | Hold seats for 10 minutes; max 1 active hold per user. |
| FR-BOOK-04 | All-or-nothing seat allocation; no partial booking. |
| FR-BOOK-05 | Generate a unique PNR; snapshot journey and fare on the booking. |
| FR-BOOK-06 | Booking creation is idempotent. |
| FR-BOOK-07 | Expired holds release seats; expired holds do not block new bookings. |
| FR-BOOK-08 | Booking closes 5 minutes before boarding-station departure. |

### Payments
| ID | Requirement |
|---|---|
| FR-PAY-01 | Create an SSLCOMMERZ payment session for the exact booking total in BDT. |
| FR-PAY-02 | Card/wallet data is collected only by SSLCOMMERZ; RTBS stores transaction IDs and status only. |
| FR-PAY-03 | Confirm payment only via verified IPN/webhook or authoritative server-side validation. |
| FR-PAY-04 | Webhooks are signature/validation-checked, replay-protected, and idempotent. |
| FR-PAY-05 | Successful payment confirms the booking and seat allocations atomically. |
| FR-PAY-06 | Failed/abandoned payment leaves the booking pending until hold expiry. |
| FR-PAY-07 | Duplicate/erroneous payments are flagged to Admin for manual offline resolution; no automatic refunds. |

### Cancellation
| ID | Requirement |
|---|---|
| FR-CANCEL-01 | Passenger can cancel a `pending_payment` or `confirmed` booking any time before boarding-station departure. |
| FR-CANCEL-02 | Cancellation releases seats and marks the booking cancelled. |
| FR-CANCEL-03 | For confirmed bookings, **no money is returned**; the UI must state this clearly before confirmation. Cancelling a pending hold simply releases the seats. |
| FR-CANCEL-04 | Cancellation is idempotent and audited. |
| FR-CANCEL-05 | Staff can cancel bookings/schedules with a reason; no refunds. |

### Admin & notifications
| ID | Requirement |
|---|---|
| FR-ADMIN-01 | Admin manages users, roles, train assignments, and settings. |
| FR-ADMIN-02 | Staff can search bookings by PNR/email/date; access is audited. |
| FR-ADMIN-03 | Sales and occupancy reports for Admin and Train Operators (own trains). |
| FR-NOTIF-01 | Send booking confirmation email with PNR and journey details. |
| FR-NOTIF-02 | Send cancellation email. |

---

## 5. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-PERF-01 | Search p95 ≤ 500 ms; booking p95 ≤ 1.5 s excluding SSLCOMMERZ latency. |
| NFR-SCALE-01 | Support ~500 concurrent users and ~20 booking attempts/minute at pilot launch. |
| NFR-AVAIL-01 | 99.5% monthly availability for MVP. |
| NFR-DATA-01 | Money in integer minor units (poisha) + BDT; UTC timestamps. |
| NFR-DATA-02 | No double booking; no confirmation without payment. |
| NFR-SEC-01 | Better Auth-managed credentials/sessions, Argon2id passwords where configured, RBAC + ownership checks, rate limits, audit logs. |
| NFR-SEC-02 | No card data stored; SSLCOMMERZ hosted checkout. |
| NFR-PRIV-01 | PII minimized; logs redacted; **1-year retention** for bookings/payments. |
| NFR-OBS-01 | Structured logs, request IDs, error tracking, key business metrics. |
| NFR-A11Y-01 | WCAG 2.2 AA for passenger flows. |
| NFR-MAINT-01 | JavaScript Express backend; strict frontend TypeScript; shared Zod contracts; modular app. |

---

## 6. Assumptions & constraints

| ID | Assumption |
|---|---|
| A-01 | Single railway operator; Train Operator is an internal scoped role. |
| A-02 | One active schedule per train per service date; a cancelled schedule may be replaced. |
| A-03 | No fare classes; one flat fare per route; all seats equivalent for pricing. |
| A-04 | No refunds in MVP; cancellation forfeits the fare. |
| A-05 | No VAT or service fee; displayed fare is the total. |
| A-06 | SSLCOMMERZ merchant account and IPN configuration are available. |
| A-07 | Frontend on Vercel; Express API on Vercel serverless functions; MongoDB Atlas replica set. |
| A-08 | Vercel Cron may run infrequently; seat expiry is enforced lazily by time checks. |
| A-09 | Email is the only notification channel. |
| A-10 | English-first UI; BDT formatting. |

---

## 7. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| No refunds creates passenger dissatisfaction/legal risk | High | Explicit pre-payment and pre-cancellation warnings; document policy; legal review |
| Password-only staff accounts | High | Strong passwords, rate limits, lockout, audit, optional IP allowlist, short sessions |
| Vercel serverless/cron limits | Medium | Lazy expiry; idempotent cron endpoints; no long-running jobs |
| Duplicate payments without auto-refund | Medium | Idempotency, IPN dedupe, admin manual resolution workflow |
| SSLCOMMERZ integration/webhook differences | Medium | Sandbox tests, validation API, reconciliation report |
| Seat double-booking | Critical | Atomic per-seat conditional updates in MongoDB transactions |
| Small pilot traffic underestimation | Medium | Load test at 3× target; Atlas monitoring |

---

## 8. Success metrics

- Booking funnel completion ≥ 65%.
- Zero double-bookings.
- Payment confirmation reconciled for ≥ 99% of successful payments.
- Search p95 ≤ 500 ms; booking p95 ≤ 1.5 s.
- Cancellation flow completes without support intervention.
- No PII/card data in logs.

---

## 9. Glossary

| Term | Meaning |
|---|---|
| **PNR** | 10-character booking reference. |
| **Trip/Schedule** | A train running on a specific date. |
| **Route** | Ordered stops with a flat fare. |
| **Segment** | `[fromSeq, toSeq)` interval on a route. |
| **Hold** | Temporary seat allocation pending payment. |
| **IPN** | SSLCOMMERZ instant payment notification. |
| **Train Operator** | Internal staff role scoped to owned trains. |

---

*End of PRD. Revision 2 reflects the locked decisions. No application code has been written.*
