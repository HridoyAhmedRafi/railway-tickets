# Roadmap

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Related:** [PRD](../00-governance/PRD.md) · [Architecture](../02-architecture/ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [User Flows](../01-product/USER-FLOWS.md) · [Security](../05-quality/SECURITY.md) · [Edge Cases](../01-product/EDGE-CASES.md) · [Testing](../05-quality/TESTING.md) · [Project Reference](../00-governance/PROJECT_REFERENCE.md)

---

## 1. Delivery assumptions

| Assumption | Value |
|---|---|
| Team | 1 full-stack engineer + part-time designer/QA |
| Working pattern | 5 days/week, ~6 productive hours/day |
| Estimate style | Ideal engineering days, then 20% buffer |
| Environments | Local, preview (Vercel), staging, production |
| Definition of done | Code + tests + docs + review + deployed to staging |
| Release cadence | Weekly to staging; production at MVP gate |

Total estimate: **~9.5 weeks of engineering + 20% buffer ≈ 11.5 weeks**.

---

## 2. Phase overview

```mermaid
gantt
    title RTBS MVP delivery
    dateFormat  YYYY-MM-DD
    axisFormat  %b %d

    section Foundations
    Phase 0 - Foundations            :p0, 2026-12-01, 4d

    section Build
    Phase 1 - Auth and users         :p1, after p0, 6d
    Phase 2 - Catalog and schedules  :p2, after p1, 9d
    Phase 3 - Search and seat map    :p3, after p2, 6d
    Phase 4 - Booking and holds      :p4, after p3, 11d
    Phase 5 - Payments               :p5, after p4, 9d

    section Launch
    Phase 6 - Cancel, notify, harden :p6, after p5, 11d
    Buffer 20%                       :buf, after p6, 10d
```

| Phase | Duration | Outcome |
|---|---|---|
| 0 | 0.5 week | Repo, CI, Atlas, Vercel, shared contracts, health check |
| 1 | 1 week | Register, verify, login, refresh, reset, roles |
| 2 | 1.5 weeks | Stations, trains, routes, schedules, seat generation |
| 3 | 1 week | Trip search, availability, seat map |
| 4 | 2 weeks | Booking, holds, expiry, cancellation foundation |
| 5 | 1.5 weeks | SSLCOMMERZ checkout, IPN, confirmation, reconciliation |
| 6 | 2 weeks | Cancellation UX, emails, reports, audit, hardening, launch |

---

## 3. Phase 0 — Foundations (0.5 week)

**Deliverables**

- npm-workspaces monorepo: `apps/web`, `apps/api`, `packages/shared`.
- Strict frontend TypeScript and JavaScript Express backend, ESLint, Prettier, Vitest, Playwright.
- `apps/api` Express app exported as a Vercel function; `/health` endpoint.
- `apps/web` Next.js App Router skeleton with Tailwind.
- MongoDB Atlas staging cluster (replica set) and local Docker replSet.
- Vercel projects for web and API; preview deployments.
- Environment variable templates; secret scanning.
- CI: install, typecheck, lint, unit tests, build.
- `packages/shared`: money, PNR alphabet, Zod primitives, error codes.

**Exit criteria**

- [ ] `GET /health` returns `200` in preview.
- [ ] CI is green on an empty PR.
- [ ] A transaction runs against the local replica set in a test.
- [ ] Web and API deploy independently.

**Risks:** Vercel/Express configuration friction; Atlas network access. Mitigate early.

---

## 4. Phase 1 — Auth and users (1 week)

**Deliverables**

- Better Auth identity/session collections and RTBS `users` role/status fields.
- Register, verify email, resend verification.
- Login, refresh rotation, logout, forgot/reset password.
- Better Auth credential lifecycle with Argon2id hashing configured; password policy + blocklist.
- Access JWT + refresh cookie + CSRF for refresh/logout.
- Role model: `passenger`, `train_operator`, `admin`.
- Profile read/update; change password.
- Login rate limit + lockout.
- Email adapter + outbox skeleton (verification/reset emails).
- Auth integration tests.

**Exit criteria**

- [ ] Register → verify → login → refresh → logout works end-to-end.
- [ ] Refresh reuse revokes the family.
- [ ] Lockout after 5 failures.
- [ ] No password/token in logs.
- [ ] RBAC guard unit-tested.

**Risks:** email deliverability (SPF/DKIM/DMARC), Argon2 memory on serverless. Test early.

---

## 5. Phase 2 — Catalog and schedules (1.5 weeks)

**Deliverables**

- Collections: `stations`, `trains`, `routes`, `schedules`, `seats`.
- Admin/Operator CRUD for stations and trains, with ownership checks.
- Route draft/publish with stop validation and flat fare.
- Schedule creation: local date/time → UTC, route snapshot, coach snapshot.
- Seat generation (one document per seat).
- Schedule cancellation request (`202`) + `job_outbox`.
- Seed script: stations, train, route, 14 days of schedules.
- Integration tests for catalog validation and seat generation.

**Exit criteria**

- [ ] Admin can create a train, route, and schedule.
- [ ] Operator cannot edit another operator's train.
- [ ] Seat count matches coach templates.
- [ ] Published routes are immutable.
- [ ] Duplicate schedule returns `409`.

**Risks:** route/stop validation complexity; seat generation volume. Keep snapshots simple.

---

## 6. Phase 3 — Search and seat map (1 week)

**Deliverables**

- `GET /trips/search` with segment-aware availability.
- `GET /trips/{id}` detail.
- `GET /trips/{id}/seat-map` with coach layout and availability.
- Search UI: form, results, empty/error states.
- Seat map UI: accessible grid, auto-assign fallback.
- Availability query tests, including expired holds and adjacent segments.

**Exit criteria**

- [ ] Search returns only trips serving the segment in order.
- [ ] `availableSeats` excludes blocking allocations.
- [ ] Expired holds do not reduce availability.
- [ ] Seat map marks the correct seats for the segment.
- [ ] Search p95 ≤ 500 ms on seed data.

**Risks:** availability query performance. Add indexes before optimizing.

---

## 7. Phase 4 — Booking and holds (2 weeks)

**Deliverables**

- `bookings` collection + PNR generation.
- `POST /bookings` transaction: hold slot, seat allocation, booking insert.
- Auto-assign and specific seat selection.
- Idempotency middleware + `idempotency_keys`.
- Booking list/detail; owner and staff access.
- Hold countdown UI; resume/cancel existing hold.
- Expiry cron endpoint + lazy expiry rules.
- Cancellation of pending bookings.
- Concurrency test suite (same seat, adjacent, one hold, transaction abort).

**Exit criteria**

- [ ] 50 concurrent requests for one seat produce exactly 1 booking.
- [ ] Adjacent-segment bookings both succeed.
- [ ] One-active-hold is enforced under concurrency.
- [ ] Expired hold frees the seat without cron.
- [ ] Idempotent replay returns the same booking.
- [ ] No partial allocation on failure.

**Risks:** transaction conflicts, retry storms. Tune retries and indexes; keep transactions short.

---

## 8. Phase 5 — Payments (1.5 weeks)

**Deliverables**

- SSLCOMMERZ adapter: init, validation, status mapping.
- `payments`, `payment_events` collections + indexes.
- `POST /bookings/{id}/payment-session`.
- IPN endpoint with validation, dedupe, and transaction.
- Success/fail/cancel redirect endpoints (no state change).
- Confirmation transaction; confirmation email.
- Late/duplicate/amount-mismatch flagging.
- Reconciliation cron endpoint.
- Sandbox test matrix: success, fail, cancel, timeout, duplicate, late, mismatch.
- Payment status UI with polling.

**Exit criteria**

- [ ] Sandbox card and bKash/Nagad payments confirm bookings.
- [ ] Forged/replayed IPN cannot confirm.
- [ ] Amount mismatch is flagged.
- [ ] Late payment is flagged, never confirmed.
- [ ] Duplicate payment is flagged.
- [ ] Reconciliation repairs a missed IPN.
- [ ] No card data stored or logged.

**Risks:** SSLCOMMERZ sandbox quirks, IPN delay. Build reconciliation from day one.

---

## 9. Phase 6 — Cancellation, notifications, reports, hardening (2 weeks)

**Deliverables**

- Passenger cancellation UX with mandatory no-refund warning.
- Staff cancellation with reason + audit.
- Schedule cancellation fan-out via cron.
- Email templates: confirmation, cancellation, schedule cancellation, verification, reset, flagged-payment admin alert.
- Admin booking search, user management, role/status changes.
- Sales and occupancy reports (operator-scoped).
- Audit log viewer.
- Security hardening: headers, CORS, CSRF, rate limits, PII redaction.
- Load test at 3× pilot target.
- Runbooks: deploy, rollback, incident, reconciliation.
- Legal pages: terms, privacy, no-refund policy.
- Staging UAT and production launch checklist.

**Exit criteria**

- [ ] Cancellation releases seats and returns `refund: null`.
- [ ] No-refund warning is shown and acknowledged before cancellation.
- [ ] Schedule cancellation cancels all affected bookings in batches.
- [ ] Emails arrive for confirmation and cancellation.
- [ ] Reports match seeded payments.
- [ ] Audit log captures staff actions.
- [ ] Load test meets targets.
- [ ] Security checklist complete.
- [ ] Legal review signed off (D-30).

**Risks:** no-refund customer pushback, email deliverability, last-minute security findings.

---

## 10. MVP gate

A release is not “MVP complete” until all are true:

### Product

- [ ] Passenger can register, verify, search, book, pay, view ticket, and cancel.
- [ ] Auto-assign and specific seat selection both work.
- [ ] Max 4 passengers enforced.
- [ ] One active hold enforced.
- [ ] 5-minute booking cutoff enforced.
- [ ] Cancellation is non-refundable and clearly communicated.
- [ ] Owner-only PNR lookup works.

### Correctness

- [ ] Zero double bookings in concurrency tests.
- [ ] No confirmation without validated payment.
- [ ] Late/duplicate/mismatched payments flagged.
- [ ] Expiry works without cron.
- [ ] Idempotency works for booking and payment session.

### Operations

- [ ] Atlas backups + PITR enabled.
- [ ] Cron jobs running and monitored.
- [ ] Error tracking + alerts.
- [ ] Runbooks written.
- [ ] Rollback tested.

### Security

- [ ] Auth, RBAC, ownership tests pass.
- [ ] Rate limits active.
- [ ] No secrets/PII/card data in logs.
- [ ] Dependency/secret scans clean.
- [ ] Penetration test or security review completed (recommended).

### Compliance

- [ ] Terms, privacy, and no-refund policy published.
- [ ] Retention/anonymisation job scheduled.
- [ ] Legal review completed (D-30).

---

## 11. Post-MVP backlog

| Priority | Item | Why | Dependency |
|---|---|---|---|
| P0 | Staff TOTP MFA | Password-only staff is the largest residual risk | D-19 |
| P0 | Refund engine | Customer protection and dispute reduction | D-20, provider refund API |
| P1 | SMS/WhatsApp notifications | Reach and deliverability | D-21 |
| P1 | PDF/QR ticket | Offline inspection | D-25 |
| P1 | Seat position preferences | Better UX | D-26 |
| P1 | Waitlist/RAC/quotas | Revenue and market fit | D-22 |
| P2 | Multi-leg/round-trip | Convenience | D-23 |
| P2 | Multi-operator marketplace | Business expansion | D-24 |
| P2 | Promo codes / dynamic pricing | Revenue | Pricing engine |
| P2 | CSV exports / finance reports | Operations | Reporting |
| P3 | Bengali localisation | Accessibility | i18n |
| P3 | Native apps | Reach | API stability |
| P3 | Dedicated worker | Long jobs | D-29 |

---

## 12. Milestones

| Milestone | Target | Evidence |
|---|---|---|
| M0 | End of week 1 | Health check, CI, Atlas, Vercel |
| M1 | End of week 2 | Auth end-to-end |
| M2 | End of week 3.5 | Catalog + schedules + seats |
| M3 | End of week 4.5 | Search + seat map |
| M4 | End of week 6.5 | Booking + holds + concurrency tests |
| M5 | End of week 8 | Payments sandbox + reconciliation |
| M6 | End of week 10 | Cancellation, reports, hardening |
| M7 | End of week 12 | UAT + launch |

---

## 13. Risk register

| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| Seat double-booking | Low | Critical | Atomic updates + concurrency tests | Backend |
| Late payment without seat | Medium | High | Grace checks + flagging + reconciliation | Backend |
| No-refund policy backlash | High | High | Clear warnings + legal review + support script | Product |
| Staff account takeover | Medium | High | Lockout, audit, short sessions; MFA next | Security |
| SSLCOMMERZ sandbox gaps | Medium | Medium | Early integration + reconciliation | Backend |
| Vercel cron limits | Medium | Low | Lazy expiry | Backend |
| Email deliverability | Medium | Medium | Domain auth + retries + monitoring | Ops |
| Scope creep (classes, refunds) | High | High | Locked scope + change control | Product |
| Underestimated load | Low | Medium | Load test at 3× | Backend |
| Atlas cost/limits | Low | Medium | Monitor; upgrade tier | Ops |

---

## 14. Change control

Any change to a locked decision (D-01…D-18) requires:

1. A written proposal with user impact, cost, and risk.
2. Updates to PRD, Business Rules, API, Database, Edge Cases, and Tests.
3. Sign-off before implementation.

Deferred decisions (D-19…D-30) are revisited after MVP launch.

---

*End of Roadmap. Revision 2 reflects the locked MVP. No application code has been written.*
