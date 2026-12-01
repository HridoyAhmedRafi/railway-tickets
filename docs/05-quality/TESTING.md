# Testing Strategy

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Related:** [PRD](../00-governance/PRD.md) · [Architecture](../02-architecture/ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [User Flows](../01-product/USER-FLOWS.md) · [Security](SECURITY.md) · [Edge Cases](../01-product/EDGE-CASES.md) · [Roadmap](../06-execution/ROADMAP.md) · [Project Reference](../00-governance/PROJECT_REFERENCE.md)

---

## 1. Principles

- **Test the invariants, not the implementation.** The two critical invariants are “no double booking” and “no confirmation without validated payment.”
- **Use a real replica set.** Transactions cannot be validated against a standalone MongoDB.
- **Deterministic time.** Inject a clock; never depend on wall-clock timing in tests.
- **Test at the boundary.** Zod schemas, HTTP status codes, and database state.
- **Every bug gets a regression test.** Especially concurrency and payment cases.
- **Fast feedback first.** Unit and integration tests run on every PR; E2E and load run on a schedule.

---

## 2. Test pyramid

| Layer | Count (target) | Runtime | Runs |
|---|---|---|---|
| Unit | 250+ | < 30 s | Every PR |
| Integration (API + replica set) | 120+ | < 5 min | Every PR |
| Contract (OpenAPI/Zod) | 40+ | < 1 min | Every PR |
| Concurrency | 10 scenarios | < 3 min | Every PR |
| E2E (Playwright) | 17 journeys | < 10 min | PR + nightly |
| Payment sandbox | 14 scenarios | Manual/scheduled | Nightly/staging |
| Load (k6) | 6 scenarios | 20–40 min | Weekly/pre-release |
| Security | 22+ checks | < 10 min | Weekly/pre-release |
| Accessibility | 8 flows | < 5 min | PR + weekly |

---

## 3. Environments and data

| Environment | Database | Purpose |
|---|---|---|
| Local | Docker single-node replSet | Development |
| CI | `mongodb-memory-server` replSet | Automated tests |
| Staging | Atlas M10 | E2E, payment sandbox, UAT |
| Production | Atlas M10 | Smoke tests only |

Test data rules:

- Factories create users, trains, routes, schedules, and seats.
- Emails are unique per test (`user+{uuid}@example.test`).
- Fixed clock: `2026-12-01T05:00:00Z` unless a test advances time.
- Each integration test cleans its collections or uses a unique database.
- Never use production data in tests.

---

## 4. Unit tests

| Area | Cases |
|---|---|
| Money | poisha arithmetic, formatting, min/max, no floating point |
| PNR | alphabet, length, collision retry, crypto RNG source |
| Segment overlap | `[0,2)` vs `[2,4)` allowed; `[0,3)` vs `[2,4)` conflict; boundary cases |
| Hold windows | `holdExpiresAt`, `paymentGraceUntil`, departure cap |
| Booking state machine | allowed/forbidden transitions |
| Payment state machine | allowed/forbidden transitions |
| Refund absence | cancellation never creates a refund object |
| Fare | `total = fare × count`; snapshot immutability |
| Validation | passenger count, age, gender, names, stop order |
| Authz policy | role + ownership matrix |
| Redaction | logs mask email/phone/tokens |
| Report math | capacity/occupied seat-segments, load factor rounding |

Quality gate: **≥90% line coverage** for `packages/shared` domain helpers and API domain services; **100% branch coverage** for money, segment overlap, and state guards.

---

## 5. Integration tests

Run the Express app against a real MongoDB replica set.

| Area | Scenarios |
|---|---|
| Auth | register, verify, login, refresh rotation, reuse detection, reset, lockout |
| Catalog | station/train/route CRUD, publish immutability, ownership |
| Schedules | creation, seat generation count, duplicate date, cancellation |
| Search | segment filtering, availability, cancelled schedules excluded |
| Booking | create, idempotency, one hold, specific seats, auto-assign, cutoff |
| Expiry | pending → expired, allocations released, hold slot cleared |
| Payment | init, valid IPN, invalid IPN, duplicate, late, mismatch, orphan |
| Cancellation | confirmed/pending, idempotency, after departure, staff reason |
| Admin | booking search, role change, suspend, reports, audit |
| Data | TTL indexes exist, unique indexes enforce constraints |

Integration tests assert both HTTP response **and** database state.

---

## 6. Concurrency tests

These are the most important tests in the project. Run with `Promise.allSettled` against the real replica set.

| ID | Scenario | Expected |
|---|---|---|
| CT-01 | 50 parallel bookings for the same seat and segment | Exactly 1 `201`; 49 `409 SEAT_UNAVAILABLE`; 1 allocation |
| CT-02 | 20 parallel bookings for adjacent segments on one seat | All succeed; allocations do not overlap |
| CT-03 | 20 parallel bookings for overlapping segments | Only non-overlapping set succeeds; no seat has two blocking overlaps |
| CT-04 | 10 parallel bookings by one user | Exactly 1 `201`; 9 `409 ACTIVE_HOLD_EXISTS` |
| CT-05 | 5-seat booking where 1 seat is taken mid-transaction | Whole booking aborts; 0 allocations for that booking |
| CT-06 | Booking starts just before grace; payment confirms at boundary | Confirmation succeeds only if `now < paymentGraceUntil`; otherwise flagged |
| CT-07 | Cancellation and IPN confirmation race | One terminal state; if cancelled, payment flagged; no confirmed+cancelled |
| CT-08 | Schedule cancellation and new booking race | Booking fails with `SCHEDULE_CANCELLED` or is included in cancellation; no orphan confirmed booking |
| CT-09 | Duplicate idempotency requests in parallel | One booking; other gets stored response or `409 IN_PROGRESS` |
| CT-10 | Expiry cron and new booking race | Seat is allocated to at most one booking; old booking becomes `expired` |

Assertions after every concurrency test:

- No seat has two blocking allocations with overlapping segments.
- Every confirmed booking has exactly `passengerCount` confirmed allocations.
- Every pending booking past grace is either expired or has no blocking allocations.
- No payment is `succeeded` without a `confirmed` or `flagged` booking.

---

## 7. Payment tests

Use the SSLCOMMERZ sandbox. Never use live credentials in CI.

| ID | Scenario | Expected |
|---|---|---|
| PT-01 | Create payment session for pending booking | `200` with `gatewayUrl`; payment `initiated` |
| PT-02 | Valid IPN with matching amount/currency | Booking `confirmed`; payment `succeeded`; email queued |
| PT-03 | IPN with invalid `val_id` | `400`; no confirmation; event logged |
| PT-04 | IPN with wrong amount | Payment `flagged`; booking unchanged |
| PT-05 | IPN with wrong currency | Payment `flagged`; booking unchanged |
| PT-06 | Duplicate IPN | Idempotent; one confirmation; one email |
| PT-07 | Payment after grace | Payment `flagged`; booking `expired`/unchanged |
| PT-08 | Payment after seat reallocation | Payment `flagged`; no confirmation |
| PT-09 | Second successful payment for one booking | Second payment `flagged`; no double confirmation |
| PT-10 | Unknown `tran_id` | Event `orphan`; `200`; alert |
| PT-11 | Browser redirect only (no IPN) | Booking stays pending; reconciliation confirms if valid |
| PT-12 | Reconciliation finds successful payment | Confirms within grace or flags |
| PT-13 | Failed checkout | Payment `failed`; booking pending until expiry |
| PT-14 | Amount tampering in request | Ignored; server amount used |

Additional checks:

- Raw payload stored redacted (no card number).
- `tran_id` unique.
- Payment event `eventKey` unique.
- No refund API call anywhere in the code path.

---

## 8. Contract tests

- OpenAPI 3.1 document validates against the schema.
- Every route has a request/response schema.
- Zod schemas and OpenAPI agree (generated from the same source).
- Error envelope shape is consistent.
- Status codes match the API document.
- Breaking changes require a version bump.

---

## 9. End-to-end tests (Playwright)

| ID | Journey |
|---|---|
| ET-01 | Register → verify → login |
| ET-02 | Search → select trip → auto-assign → pay (sandbox) → ticket |
| ET-03 | Search → seat map → choose specific seats → pay → ticket |
| ET-04 | Booking → hold countdown → cancel pending |
| ET-05 | Booking → pay → cancel confirmed → no-refund notice |
| ET-06 | Second booking while a hold is active → resume/cancel |
| ET-07 | Owner views booking by PNR; another user gets 404 |
| ET-08 | Admin creates station/train/route/schedule → appears in search |
| ET-09 | Operator cannot edit another operator's train |
| ET-10 | Admin cancels schedule → affected booking cancelled → email |
| ET-11 | Admin views sales/occupancy |
| ET-12 | Admin resolves a flagged payment with a note |
| ET-13 | Mobile viewport: search → book → pay |
| ET-14 | Keyboard-only: search → seat map → book |
| ET-15 | Expired hold shows expired state and frees seats |
| ET-16 | Admin promotes a passenger to staff → forced password reset → staff login |
| ET-17 | Admin reads seeded operational settings (read-only) |

E2E uses a seeded staging database and a test payment provider stub where possible. Real sandbox tests are manual/scheduled to avoid flakiness.

---

## 10. Security tests

| ID | Check |
|---|---|
| ST-01 | Every admin route rejects `passenger` and unauthenticated callers |
| ST-02 | Operator cannot access another operator's resources |
| ST-03 | Booking IDOR returns `404` for non-owners |
| ST-04 | PNR lookup requires owner/staff + reason |
| ST-05 | Login lockout after 5 failures |
| ST-06 | Rate limits return `429` with `Retry-After` |
| ST-07 | Refresh token reuse revokes the family |
| ST-08 | CSRF missing/invalid on refresh/logout is rejected |
| ST-09 | CORS rejects unknown origins |
| ST-10 | Security headers present |
| ST-11 | NoSQL injection payloads are treated literally |
| ST-12 | XSS payloads render escaped |
| ST-13 | Webhook replay cannot double-confirm |
| ST-14 | Invalid IPN signature/validation is rejected |
| ST-15 | Cron endpoints reject missing/wrong secret |
| ST-16 | Logs contain no passwords/tokens/full PII |
| ST-17 | Secrets not present in client bundle |
| ST-18 | Dependency audit clean (or accepted risk documented) |
| ST-19 | Rate limit fails closed for auth/payment when Redis is down |
| ST-20 | Suspended user cannot refresh or book |
| ST-21 | Staff booking/PNR view without `X-Audit-Reason` returns `400`; with it, an audit row is written |
| ST-22 | Staff Better Auth session cannot exceed the 8-hour absolute lifetime |

---

## 11. Load tests (k6)

Target: ~500 concurrent users, ~20 booking attempts/minute, 3× safety margin.

| ID | Scenario | Pass criteria |
|---|---|---|
| LT-01 | Search: 500 VUs for 10 min | p95 ≤ 500 ms; error < 1% |
| LT-02 | Seat map: 300 VUs for 5 min | p95 ≤ 800 ms; error < 1% |
| LT-03 | Booking burst: 60 attempts/min for 10 min | p95 ≤ 1.5 s; no double bookings |
| LT-04 | Payment IPN burst: 120/min for 5 min | p95 ≤ 500 ms; no duplicate confirmations |
| LT-05 | Cron batch: 500 pending bookings | Completes within function limit or batches correctly |
| LT-06 | Soak: 100 VUs for 2 hours | No memory growth, no connection leak, error < 0.5% |

After each run:

- Run the integrity check.
- Verify Atlas CPU/memory and slow queries.
- Verify no 5xx spikes.
- Record results in the release notes.

---

## 12. Accessibility tests

- Automated: axe-core on search, trip detail, seat map, booking form, payment return, cancellation modal, ticket.
- Manual: keyboard-only, screen reader (NVDA/VoiceOver), 200% zoom, reduced motion.
- Contrast ≥ 4.5:1 for text.
- Seat map buttons have accessible names/states.
- Modal focus trap and restore.
- Error summary announced.

Target: WCAG 2.2 AA for passenger flows.

---

## 13. Manual and UAT

Before launch:

- [ ] Real sandbox payment with card and bKash/Nagad.
- [ ] Email delivery to Gmail/Outlook.
- [ ] Cancellation warning reviewed by product/legal.
- [ ] Admin/Operator role walkthrough.
- [ ] Report numbers reconciled with a spreadsheet.
- [ ] Mobile devices: iOS Safari, Android Chrome.
- [ ] Slow network (3G) booking flow.
- [ ] Incident runbook tabletop.

---

## 14. CI pipeline

```text
PR:
  install → typecheck → lint → unit → integration (replSet) → contract → build → e2e (smoke)

Nightly:
  full e2e → payment sandbox (staging) → accessibility → dependency audit

Weekly / pre-release:
  load (staging) → security checks → backup restore drill
```

Rules:

- Required checks block merge.
- Flaky tests are quarantined and fixed within 2 days.
- Test reports and coverage uploaded as artifacts.
- Secrets are injected from CI secrets, never committed.
- Database migrations/index creation run before integration tests.

---

## 15. Quality gates

| Gate | Threshold |
|---|---|
| Unit coverage (domain) | ≥90% |
| Overall coverage | ≥70% |
| Critical-path branch coverage | 100% (money, segment overlap, state guards) |
| Lint/type errors | 0 |
| Integration failures | 0 |
| Concurrency failures | 0 |
| Security high/critical | 0 |
| Accessibility critical | 0 |
| Load p95 | Meets NFR |

---

## 16. Defect severity

| Severity | Definition | Example | SLA |
|---|---|---|---|
| S1 | Data loss, double booking, payment bypass, breach | Two confirmed bookings on one seat | Fix immediately; block release |
| S2 | Major flow broken, wrong money | Cannot pay; wrong total | Fix before release |
| S3 | Minor flow/UI issue | Seat map label wrong | Next release |
| S4 | Cosmetic | Typo | Backlog |

Every S1/S2 gets a regression test and a post-mortem.

---

## 17. Definition of done

A feature is done when:

- [ ] Acceptance criteria met.
- [ ] Unit + integration tests added.
- [ ] Concurrency/payment implications tested where relevant.
- [ ] API docs updated.
- [ ] Error states and empty states handled.
- [ ] Accessibility checked.
- [ ] Security reviewed (authz, input, PII).
- [ ] Deployed to staging and verified.
- [ ] No new high/critical dependency or security findings.

---

## 18. Test traceability

| Requirement | Tests |
|---|---|
| FR-AUTH-01…05 | Unit auth, integration auth, ET-01, ST-05/06/07/08/22 |
| FR-CAT-01…06 | Integration catalog, ET-08/09 |
| FR-SEARCH-01/02 | Unit segment, integration search, ET-02, LT-01 |
| FR-BOOK-01…08 | Unit holds/state, CT-01…10, ET-02/03/04/06, LT-03 |
| FR-PAY-01…07 | PT-01…14, ET-02, ST-13/14, LT-04 |
| FR-CANCEL-01…05 | Integration cancel, CT-07, ET-05/10 |
| FR-ADMIN-01…03 | Integration admin, ET-08/09/11/12/16/17, ST-21 |
| FR-NOTIF-01/02 | Integration outbox, E2E email stub |
| NFR-PERF-01 | LT-01/02/03 |
| NFR-SCALE-01 | LT-01…06 |
| NFR-SEC-01/02 | ST-01…22 |
| NFR-PRIV-01 | Retention tests, log redaction tests |
| NFR-A11Y-01 | Accessibility suite |

---

*End of Testing Strategy. Revision 2 reflects the locked MVP. No application code has been written.*
