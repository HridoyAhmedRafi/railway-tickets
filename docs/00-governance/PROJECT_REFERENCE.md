# Project Reference

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Purpose:** Single entry point for the documentation set, canonical terms, decisions, invariants, and open items.

---

## 1. What this project is

RTBS is a production-minded railway ticket booking web app for a **single railway operator in Bangladesh**.

A passenger can:

1. Register and verify an email.
2. Search trips by origin, destination, and date.
3. Choose seats automatically or from a seat map.
4. Hold 1–4 seats for 10 minutes (+2-minute payment grace).
5. Pay in **BDT via SSLCOMMERZ**.
6. Receive a PNR and email confirmation.
7. View or cancel the booking before departure. **Cancellation is non-refundable.**

Staff can:

- Admin: manage users, stations, trains, routes, schedules, bookings, payments, reports, audit.
- Train Operator: manage their own trains/routes/schedules and view bookings/reports for those trains.

The MVP deliberately excludes fare classes, VAT, service fees, refunds, waitlists/quotas, multi-leg trips, and SMS/WhatsApp.

---

## 2. Documentation index

| Document | What it covers |
|---|---|
| [PRD](PRD.md) | Goals, roles, scope, FR/NFR, assumptions, risks, metrics |
| [Architecture](../02-architecture/ARCHITECTURE.md) | System design, deployment, seat allocation, holds, payments, cron jobs, ADRs |
| [Database](../03-database/DATABASE.md) | Collections, schemas, indexes, transactions, invariants, retention, capacity |
| [API](../04-api/API.md) | REST conventions, errors, endpoints, examples, idempotency, rate limits |
| [Business Rules](BUSINESS-RULES.md) | Fares, segments, seats, holds, lifecycle, payments, cancellation, roles, reporting |
| [User Flows](../01-product/USER-FLOWS.md) | End-to-end passenger/staff journeys, failure branches, UX/accessibility |
| [Security](../05-quality/SECURITY.md) | Threat model, authN/authZ, payment security, PII, abuse controls, incident response |
| [Edge Cases](../01-product/EDGE-CASES.md) | 191 edge cases with expected behaviour and references |
| [Roadmap](../06-execution/ROADMAP.md) | Phases 0–6, estimates, milestones, MVP gate, backlog |
| [Testing](../05-quality/TESTING.md) | Test pyramid, concurrency/payment/load/security tests, CI, DoD |
| [Performance Baseline](../05-quality/PERFORMANCE-BASELINE.md) | Repeatable local probe, current medians/p95, how they map to the latency NFR |
| [Architecture Review](../02-architecture/ARCHITECTURE-REVIEW.md) | Senior architecture/database review, findings, decisions, and implementation blockers |
| [System Architecture](../02-architecture/SYSTEM-ARCHITECTURE.md) | Complete frontend, backend, database, deployment, security, and reliability architecture |
| [Technology Stack](../02-architecture/TECH-STACK.md) | Recommended frontend, backend, database, provider, testing, deployment, and monitoring technologies |

---

## 3. Canonical terms

| Term | Meaning |
|---|---|
| **PNR** | 10-character booking reference from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` |
| **Station** | A boarding/alighting point with a unique code |
| **Route** | Ordered stops with a flat fare; published versions are immutable |
| **Segment** | Half-open interval `[fromSeq, toSeq)` on a route |
| **Schedule / Trip** | A train running on a specific `serviceDate` |
| **Seat** | One physical seat on one schedule, with embedded allocations |
| **Allocation** | A booking's claim on a seat for a segment |
| **Hold** | Temporary allocation pending payment |
| **Grace** | 2 minutes after hold expiry during which payment can still confirm |
| **IPN** | SSLCOMMERZ instant payment notification |
| **Flagged payment** | Money may have been taken but the booking cannot be confirmed; resolved offline |
| **Train Operator** | Internal staff role scoped to owned trains |
| **Admin** | Full-platform staff role |

### 3.1 Canonical values

| Item | Value |
|---|---|
| Currency | BDT, integer poisha |
| API base | `/api/v1` |
| Roles | `passenger`, `train_operator`, `admin` |
| Booking statuses | `pending_payment`, `confirmed`, `cancelled`, `expired` |
| Payment statuses | `initiated`, `pending`, `succeeded`, `failed`, `cancelled`, `flagged` |
| Allocation statuses | `held`, `confirmed`, `released`, `expired` |
| Schedule statuses | `scheduled`, `cancelled`, `completed` |
| Max passengers | 4 |
| Hold | 10 minutes |
| Grace | 2 minutes |
| Active holds per user | 1 |
| Booking cutoff | 5 minutes before boarding-station departure |
| Retention | 1 year |
| Refunds | None |

### 3.2 Core endpoints

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/auth/register` | Register |
| `POST` | `/auth/login` | Login |
| `POST` | `/auth/refresh` | Rotate Better Auth session |
| `GET` | `/trips/search` | Segment-aware search |
| `GET` | `/trips/{scheduleId}/seat-map` | Seat map |
| `POST` | `/bookings` | Create booking + hold |
| `POST` | `/bookings/{id}/payment-session` | SSLCOMMERZ session |
| `POST` | `/webhooks/sslcommerz/ipn` | Payment notification |
| `GET` | `/bookings/{id}` | Booking detail |
| `POST` | `/bookings/{id}/cancel` | Cancel (no refund) |
| `POST` | `/admin/schedules/{id}/cancel` | Cancel schedule |
| `GET` | `/admin/reports/sales` | Sales report |
| `GET` | `/admin/reports/occupancy` | Occupancy report |

---

## 4. Decision register

### 4.1 Locked decisions

| ID | Decision | Value |
|---|---|---|
| D-01 | Market/currency/tax | Bangladesh, BDT, no VAT |
| D-02 | Payment provider | SSLCOMMERZ, all enabled methods |
| D-03 | Refunds | None; cancel before departure, no money returned |
| D-04 | Seat selection | Auto-assign + optional seat map |
| D-05 | Passengers | 1–4; every passenger pays and occupies a seat; ages 1–120 |
| D-06 | Pricing | No classes; flat fare per route; no service fee |
| D-07 | Holds | 10 min + 2 min grace; 1 active hold per user |
| D-08 | Auth | Email/password; staff password-only (no MFA) |
| D-09 | Roles | `passenger`, `train_operator`, `admin`; single operator |
| D-10 | Scale | ~500 concurrent users; ~20 booking attempts/min |
| D-11 | Hosting | Next.js on Vercel; Express API on Vercel; Atlas; Vercel Cron |
| D-12 | Notifications | Email only |
| D-13 | Inventory | General pool; no waitlist/RAC/quota/Tatkal |
| D-14 | Trip scope | Separate one-way bookings only |
| D-15 | Retention | 1 year for bookings/payments/audit |
| D-16 | Booking cutoff | 5 minutes before boarding-station departure |
| D-17 | PNR lookup | Owner login required |
| D-18 | Reports | Sales + occupancy |

### 4.2 Deferred decisions

| ID | Decision | Default until revisited |
|---|---|---|
| D-19 | Staff MFA | Not in MVP; add TOTP first post-MVP |
| D-20 | Refund engine | Not in MVP; manual offline resolution |
| D-21 | SMS/WhatsApp | Email only |
| D-22 | Waitlist/RAC/quotas | General pool only |
| D-23 | Multi-leg/round-trip | Separate bookings |
| D-24 | Multi-operator marketplace | Single operator |
| D-25 | PDF/QR ticket | Printable HTML ticket |
| D-26 | Seat position preference | Best-effort window/aisle |
| D-27 | Additional payment providers | SSLCOMMERZ only |
| D-28 | Email provider | Provider selection is deferred; use an isolated adapter |
| D-29 | Dedicated worker | Vercel Cron endpoints |
| D-30 | Legal/tax review | Required before launch |

---

## 5. Non-negotiable invariants

| ID | Invariant |
|---|---|
| INV-01 | A seat never has two blocking allocations for overlapping segments |
| INV-02 | A booking is never confirmed without a validated successful payment |
| INV-03 | A payment after `paymentGraceUntil` never confirms a booking |
| INV-04 | A confirmed booking has exactly `passengerCount` confirmed allocations |
| INV-05 | A user has at most one active hold |
| INV-06 | `totalMinor = farePerPassengerMinor × passengerCount`; no hidden charges |
| INV-07 | PNR is unique forever |
| INV-08 | Cancellation releases seats and never creates a refund |
| INV-09 | Money is integer poisha; timestamps are UTC |
| INV-10 | No card/wallet credentials are stored by RTBS |
| INV-11 | Expired holds stop blocking at the grace boundary, regardless of cron |
| INV-12 | Staff access is role- and ownership-checked and audited |

---

## 6. Consistency checks performed

Revision 2 was checked for:

- **Links and anchors:** every relative link in all 11 documents resolves to an existing file/heading.
- **Decision IDs:** every referenced D-ID exists in the register; locked vs deferred is consistent.
- **Status names:** booking/payment/allocation/schedule statuses match across PRD, Database, API, Business Rules, User Flows, Edge Cases, and Testing.
- **Numeric rules:** 4 passengers, 10-minute hold, 2-minute grace, 5-minute cutoff, 1 active hold, 1-year retention, 10-character PNR.
- **Money examples:** fare × passengers; no tax/fee/refund lines.
- **No-refund language:** cancellation responses use `refund: null`; no refund endpoint, job, or status exists.
- **Hosting:** no NestJS, worker process, Redis-as-queue, Stripe, Razorpay, VAT, class, or mandatory-MFA claims remain.
- **Segment math:** `[fromSeq, toSeq)` and the overlap predicate are identical everywhere.
- **Payment flow:** IPN validation is authoritative; redirects never change state.
- **Cron:** expiry is lazy; cron is cleanup/notification only.

If a future change contradicts any of these, update this document and every affected file in the same change.

---

## 7. Architecture at a glance

```mermaid
flowchart LR
    U[Passenger / Staff browser] --> W[Next.js on Vercel]
    W -->|HTTPS JSON| A[Express API on Vercel]
    A --> DB[(MongoDB Atlas replica set)]
    A --> P[SSLCOMMERZ hosted checkout]
    P -->|IPN| A
    A --> M[Email provider]
    C[Vercel Cron] -->|CRON_SECRET| A
```

Key mechanisms:

- **Seat safety:** per-seat documents with embedded segment allocations, updated conditionally inside MongoDB transactions.
- **Holds:** 10 minutes + 2-minute grace; lazy expiry; one active hold per user via a conditional update on `users`.
- **Payments:** server-side amount; SSLCOMMERZ validation API; idempotent IPN; late/duplicate payments flagged, never auto-refunded.
- **Jobs:** transactional outbox + cron endpoints; bounded batches; leases.
- **Security:** Better Auth credentials/sessions, Argon2id password configuration, RBAC + ownership, rate limits, audit logs, PII redaction.

---

## 8. Known risks and open items

| Item | Type | Owner | Notes |
|---|---|---|---|
| No refunds | Business/legal | Product + legal | Clear warnings; legal review (D-30) |
| Staff password-only | Security | Engineering | MFA is first post-MVP item (D-19) |
| Duplicate payments | Operations | Admin | Manual offline resolution workflow |
| Vercel Cron frequency | Operations | Engineering | Lazy expiry keeps correctness |
| SSLCOMMERZ sandbox access | Dependency | Engineering | Need store ID/password + IPN URL |
| Email provider/domain verification | Dependency | Engineering | Provider selection, sender domain, SPF/DKIM/DMARC |
| Atlas cluster | Dependency | Engineering | M10 staging/production |
| Legal pages | Compliance | Product | Terms, privacy, no-refund policy |
| Load test environment | QA | Engineering | Staging at 3× pilot load |

No blocking **product** questions remain for the locked MVP. The items above are setup, legal, or post-MVP.

---

## 9. Official references

- MongoDB transactions (replica set requirement): <https://www.mongodb.com/docs/manual/core/transactions/>
- MongoDB TTL indexes: <https://www.mongodb.com/docs/manual/core/index-ttl/>
- MongoDB read/write concerns: <https://www.mongodb.com/docs/manual/reference/read-concern/> and <https://www.mongodb.com/docs/manual/reference/write-concern/>
- Vercel Cron Jobs: <https://vercel.com/docs/cron-jobs>
- Vercel Functions limits: <https://vercel.com/docs/functions/limitations>
- Next.js App Router: <https://nextjs.org/docs/app>
- Express: <https://expressjs.com/>
- SSLCOMMERZ developer documentation: <https://developer.sslcommerz.com/>
- Argon2: <https://github.com/P-H-C/phc-winner-argon2>
- OWASP ASVS: <https://owasp.org/www-project-application-security-verification-standard/>
- OWASP Top 10: <https://owasp.org/www-project-top-ten/>
- WCAG 2.2: <https://www.w3.org/TR/WCAG22/>

> Provider APIs and Vercel limits change. Re-check the official docs during Phase 0 and before launch.

---

## 10. Approval checklist

Before implementation begins:

- [ ] Architecture review findings and unresolved implementation decisions are approved.
- [ ] Product owner confirms D-01…D-18.
- [ ] Legal confirms the no-refund policy and 1-year retention (D-30).
- [ ] SSLCOMMERZ sandbox credentials and IPN URL are available.
- [ ] Email provider account/domain is available.
- [ ] Atlas staging cluster is provisioned.
- [ ] Vercel projects and domains are reserved.
- [ ] Email templates and warning copy are approved.
- [ ] Support script for “no refund” and flagged payments is written.
- [ ] Scope is frozen for MVP; changes go through §14 of the Roadmap.

**No application code has been written.** Implementation starts only after approval.

---

*End of Project Reference. Revision 2 reflects the locked MVP.*
