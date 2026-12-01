# Security

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Related:** [PRD](../00-governance/PRD.md) · [Architecture](../02-architecture/ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [User Flows](../01-product/USER-FLOWS.md) · [Edge Cases](../01-product/EDGE-CASES.md) · [Roadmap](../06-execution/ROADMAP.md) · [Testing](TESTING.md) · [Project Reference](../00-governance/PROJECT_REFERENCE.md)

---

## 1. Security objectives

| Objective | Why it matters |
|---|---|
| **Prevent double-selling a seat** | Inventory integrity is the product's core promise |
| **Never confirm an unverified payment** | Direct financial loss and fraud |
| **Protect passenger PII** | Names, phone numbers, travel patterns |
| **Prevent account takeover** | Bookings, cancellations, and PII are behind accounts |
| **Prevent staff abuse** | Staff can cancel bookings and view PII |
| **Keep the service available** | Seat hoarding and credential stuffing are likely |

**Out of scope for MVP:** PCI DSS card-data scope (SSLCOMMERZ hosts checkout), MFA for staff (D-19), SOC 2, formal penetration test before launch (recommended, not required).

---

## 2. Assets

| Asset | Sensitivity | Store |
|---|---|---|
| Passenger PII (name, email, phone, age, gender) | High | MongoDB |
| Credentials (password hashes) | Critical | MongoDB |
| Better Auth sessions/credentials | Critical | MongoDB/Better Auth adapter |
| Booking/seat state | Critical | MongoDB |
| Payment records | High | MongoDB |
| SSLCOMMERZ store credentials | Critical | Vercel env |
| Better Auth secret and session credentials | Critical | Vercel env |
| Audit logs | High | MongoDB |
| Email content | Medium | Outbox (transient) |

---

## 3. Trust boundaries

```mermaid
flowchart LR
    B[Browser untrusted] -->|HTTPS| V[Vercel edge]
    V --> A[Express API]
    A --> DB[(Atlas)]
    A --> P[SSLCOMMERZ]
    P -->|IPN untrusted until validated| A
    C[Vercel Cron] -->|shared secret| A
```

Rules:

- All browser input is untrusted, including IDs, amounts, roles, and seat IDs.
- IPN payloads are untrusted until validated server-side.
- Cron requests are authenticated but still validated.
- The API never trusts `X-Forwarded-*` for authorization decisions beyond logging.

---

## 4. Threat model

| ID | Threat | Vector | Impact | Controls |
|---|---|---|---|---|
| T-01 | Double booking | Concurrent requests for the same seat/segment | Lost inventory, disputes | Atomic conditional seat updates in a transaction; unique seat identity; concurrency tests |
| T-02 | Payment spoofing | Forged IPN / replay | Free tickets | Validate `val_id` with SSLCOMMERZ; verify amount/currency/tran_id; dedupe events |
| T-03 | Amount tampering | Client sends a lower amount | Revenue loss | Server-side fare; ignore client amounts |
| T-04 | Account takeover | Credential stuffing, phishing | PII/booking theft | Better Auth credentials, Argon2id password hashing, rate limits, lockout, breach-password blocklist |
| T-05 | Session theft | XSS, shared device | Account takeover | Better Auth HttpOnly/Secure cookies, short access credentials, session rotation, CSP |
| T-06 | IDOR | Enumerating booking IDs/PNRs | PII leak | Ownership checks on every read/write; PNR lookup owner-only; 404 for non-owners |
| T-07 | PNR enumeration | Guessing 10-char PNRs | PII leak | 32^10 space + owner login + rate limits |
| T-08 | Seat hoarding | Creating many holds | Inventory starvation | One active hold per user; 10-min hold; rate limits; account suspension |
| T-09 | Staff abuse | Insider cancels/looks up PII | Fraud/privacy | RBAC + ownership; audit; reason required; least privilege |
| T-10 | Brute force staff login | Password-only staff | Admin takeover | 12+ char policy, lockout, rate limit, anomaly alerts, optional IP allowlist |
| T-11 | Injection | Query/NoSQL injection | Data loss/leak | Zod validation; typed queries; no `$where`; allowlisted sort fields |
| T-12 | XSS | Stored names/notes | Session theft | React escaping; CSP; sanitise email templates |
| T-13 | CSRF | Cookie-based refresh/logout | Session abuse | SameSite=Lax; CSRF token; Origin check |
| T-14 | Webhook DoS | Flood IPN endpoint | Availability | Rate limit; dedupe; bounded processing; 200 for orphans |
| T-15 | Cron abuse | Calling internal endpoints | Data mutation | Bearer `CRON_SECRET`; constant-time compare; network restrictions |
| T-16 | Enumeration via registration | Email/phone probing | Privacy | Generic responses; rate limits |
| T-17 | Email injection | Header injection in names | Spam | Sanitise template variables; no raw headers |
| T-18 | Dependency compromise | Supply chain | Full compromise | Lockfiles, audit, Dependabot, pinned actions |
| T-19 | Secret leak | Logs/repo | Full compromise | Env vars, secret scanning, redaction |
| T-20 | Data over-retention | Stale PII | Privacy risk | 1-year retention + anonymisation job |

---

## 5. Authentication

### 5.1 Passengers

- Email + password.
- Password: 8–128 chars, checked against a common-password blocklist.
- Better Auth is the credential and password lifecycle implementation; configure Argon2id password hashing (memory 19 MiB, iterations 2, parallelism 1 — tune to serverless limits) rather than its framework default when required by this MVP.
- Email verification required before booking.
- Login creates a Better Auth session. The implementation must preserve the approved 15-minute short-lived access credential mode and passenger 30-day/session-lifetime limit, or use Better Auth server sessions if that mode is explicitly approved as equivalent.
- Password reset: single-use token, 30-minute expiry, revokes all sessions.

### 5.2 Staff

- Same login mechanism, role `train_operator` or `admin`.
- **No MFA in MVP** (D-19). Compensating controls:
  - 12–128 character passwords, blocklist, no reuse.
  - 5 failed attempts per 15 minutes → 15-minute lockout.
  - Per-IP and per-account rate limits.
  - Staff sessions capped at 8 hours.
  - Promoting a passenger to staff forces a 12+ character password reset and revokes existing sessions.
  - Every sensitive action audited.
  - Optional IP allowlist for the admin console (deployment setting).
  - Alerts on login from a new country/ASN.
- This is a **known residual risk**. MFA (TOTP) is the first post-MVP security item.

### 5.3 Refresh token rotation

- Better Auth owns session creation, rotation, invalidation, and database-backed session records.
- Session/token secrets are held only in Better Auth server configuration.
- Refresh or rotation reuse must revoke the affected session family and force re-login according to Better Auth policy.
- Cookie behavior must use `HttpOnly; Secure; SameSite=Lax` and the configured `/api/v1/auth` path.

### 5.4 Access tokens

- If Better Auth bearer/JWT plugin mode is used, access credentials expire within 15 minutes.
- Access credential claims contain only subject and authentication metadata; role/status is re-read for authorization.
- No PII in the token.
- Better Auth verifies credentials or sessions on every protected request; role is re-read for staff-sensitive actions to avoid stale privileges.

---

## 6. Authorization

### 6.1 Roles

`passenger`, `train_operator`, `admin`.

### 6.2 Policy

| Resource | Passenger | Train Operator | Admin |
|---|---|---|---|
| Own profile | Read/write | Read/write | Read/write |
| Own bookings | Read/cancel | Read/cancel | Read/cancel |
| Any booking | ❌ | Own trains only | ✅ |
| Stations | Read | Read | Write |
| Trains | Read | Own trains | Write |
| Routes | Read | Own trains | Write |
| Schedules | Read | Own trains | Write/cancel |
| Users/roles | ❌ | ❌ | ✅ |
| Reports | ❌ | Own trains | ✅ |
| Audit logs | ❌ | ❌ | ✅ |
| Payments | Own | Own trains (read) | ✅ |

### 6.3 Enforcement rules

- **Deny by default.** Every route declares its required role.
- **Ownership is checked after role.** A Train Operator passing the role check must still own the train/schedule/booking.
- **Object-level checks** prevent IDOR: `booking.userId === caller.id` or staff scope.
- **No client-supplied role.** Roles come from the database.
- **404 over 403** for resources the caller should not know exist.
- **Admin cannot escalate via request body.** Role changes are explicit endpoints with audit.

### 6.4 Sensitive actions

| Action | Extra control |
|---|---|
| Change user role | Admin only + audit + confirmation |
| Cancel booking | Reason required for staff |
| Cancel schedule | Reason required + affected count shown |
| View booking PII | Reason required + audit |
| Resolve flagged payment | Note required + audit |
| Read app settings | Admin only |

---

## 7. Payment security

### 7.1 Hosted checkout

- Card/wallet data is entered only on SSLCOMMERZ pages.
- RTBS stores `tran_id`, `val_id`, amount, currency, status, and a redacted payload.
- No PAN, CVV, expiry, PIN, or wallet credentials ever reach RTBS.

### 7.2 Initiation

- Server creates the session with the server-side amount.
- `tran_id` is unique and unguessable enough for correlation, e.g. `RTBS-{bookingId}-{random}`.
- Store credentials are server-side only.
- The success/fail/cancel URLs are fixed by configuration, not user input (prevents open redirect).

### 7.3 IPN validation

For every IPN:

1. Parse form data with a size limit.
2. Deduplicate on `eventKey` (`tran_id` + `val_id` + status).
3. Call the SSLCOMMERZ validation API with `val_id`.
4. Require:
   - validation status `VALID` (or provider-equivalent success),
   - `tran_id` matches a stored payment,
   - `amount` equals `payment.amountMinor / 100`,
   - `currency` is `BDT`,
   - payment is not already `succeeded`.
5. Process in a transaction.
6. Respond `200 OK` for handled/orphan events; `400` for malformed/invalid.

**Do not trust `verify_sign` alone.** The validation API is authoritative.

### 7.4 Replay and duplicates

- `payment_events.eventKey` is unique.
- Confirmation is idempotent by payment status.
- A second successful payment is `flagged`, not applied.
- Late payments are `flagged`, not confirmed.

### 7.5 Refunds

There is no refund API integration in MVP. Flagged/duplicate payments are resolved offline by an admin with an audit note. This is a business risk documented in the PRD.

### 7.6 Reconciliation

- Cron validates pending payments older than 10 minutes.
- Mismatches create an alert and a `flagged` payment.
- Daily comparison against the SSLCOMMERZ dashboard is a manual admin task in MVP.

---

## 8. PII and privacy

### 8.1 Data minimisation

Collected: name, email, phone, age, gender, travel details.
Not collected: national ID, passport, card data, precise location.

### 8.2 Storage

- Atlas encryption at rest (provider-managed).
- TLS in transit.
- Optional field-level encryption for phone numbers is deferred.
- Backups inherit Atlas encryption.

### 8.3 Logging

Never log:

- passwords or password hashes;
- access/refresh tokens;
- full email addresses or phone numbers (mask: `r***@example.com`, `+88017****5678`);
- raw IPN payloads with card metadata;
- full request bodies for auth/payment routes.

Use a redaction allowlist. Log `requestId`, route, status, latency, and a hashed user ID.

### 8.4 Retention

- Bookings/payments/audit: 1 year, then anonymise (D-15).
- Seats: departure + 30 days.
- Tokens: TTL.
- Backups: 7–28 days.

### 8.5 Access

- Production PII access is limited to Admin and authorized Train Operators.
- Staff lookups require a reason and are audited.
- No PII in analytics or error reports (Sentry scrubbing).

### 8.6 Data subject requests

A manual process for access/deletion requests:
1. Verify identity.
2. Export or delete eligible data.
3. Retain financial records required by law, anonymised where possible.
4. Respond within the period required by applicable law (legal review, D-30).

---

## 9. Input and output security

- **Validation:** Zod schemas on every body/query/path; reject unknown fields on sensitive routes.
- **NoSQL injection:** never interpolate user input into query operators; allowlist sort/filter fields; reject keys starting with `$`.
- **XSS:** React escapes by default; avoid `dangerouslySetInnerHTML`; sanitise any HTML email templates; CSP.
- **Open redirect:** success/fail/cancel URLs are configuration, not request parameters.
- **SSRF:** no user-supplied URLs are fetched. The only outbound calls are to fixed provider hosts.
- **File uploads:** none in MVP.
- **Email injection:** strip CR/LF from names used in headers; use provider templates.
- **Mass assignment:** explicit DTO mapping; never spread request bodies into documents.
- **Prototype pollution:** use `Object.create(null)` for dynamic maps or validate keys.

---

## 10. CSRF, CORS, and headers

### 10.1 CSRF

- Access-token APIs are not cookie-authenticated, so CSRF does not apply to them.
- `/auth/refresh` and `/auth/logout` use the refresh cookie:
  - `SameSite=Lax`;
  - require Better Auth's configured CSRF/origin protection for cookie-based refresh/logout;
  - verify `Origin` against `WEB_ORIGIN`.
- State-changing endpoints reject requests with an unexpected `Origin`.

### 10.2 CORS

- Allow only `WEB_ORIGIN`.
- `Access-Control-Allow-Credentials: true` only for auth routes.
- No wildcard origins.
- Preflight cached for 10 minutes.

### 10.3 Headers

- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`)
- `Permissions-Policy` minimal
- CSP on the web app: default-src 'self'; script-src 'self' (nonce where needed); connect-src API + Sentry; img-src 'self' data:; frame-ancestors 'none'.

---

## 11. Abuse controls

| Control | Applies to | Behaviour |
|---|---|---|
| Rate limits | All routes | `429` + `Retry-After` |
| Account lockout | Login | 5 failures/15 min → 15-min lock |
| One active hold | Booking | `409 ACTIVE_HOLD_EXISTS` |
| Booking rate | Booking | 10/min/user |
| PNR lookup limit | Staff | 60/hour/user |
| Webhook limit | IPN | 120/min/IP |
| Payload size | All | 100 KB default; 10 KB auth |
| Bot mitigation | Register/login | Vercel WAF or Turnstile (optional) |
| Suspicious activity | Admin | Alert on spikes, new-country logins |

Rate limiting uses Upstash Redis. Auth and payment routes **fail closed** if Redis is unavailable; read-only search may fail open with a local fallback.

---

## 12. Audit logging

Audited events:

- login success/failure (staff especially);
- role/status changes;
- booking creation, confirmation, cancellation;
- schedule creation/cancellation;
- payment flag/resolution;
- settings changes;
- PII views by staff.

Record: actor, role, action, entity, before/after (redacted), reason, request ID, hashed IP, user agent, timestamp.

Rules:

- Append-only; no API to edit/delete.
- 1-year retention.
- Admin-only viewer.
- Audit writes are part of the business transaction where possible; if the audit write fails, the action fails.

---

## 13. Secrets and configuration

- All secrets in Vercel environment variables; never in the repo.
- Separate values for development, preview, and production.
- `CRON_SECRET` is at least 32 random bytes.
- Rotate JWT/refresh/CRON secrets on suspicion; rotation invalidates sessions (acceptable).
- SSLCOMMERZ sandbox credentials are never used in production.
- Secret scanning in CI (GitHub secret scanning + `gitleaks`).
- No secrets in client bundles; only `NEXT_PUBLIC_*` values are public.

---

## 14. Infrastructure and dependencies

- HTTPS only; HSTS.
- Vercel-managed TLS and DDoS protection.
- Atlas IP access list restricted to Vercel egress where feasible; otherwise strong DB credentials + TLS.
- Database user has least privilege (read/write on `rtbs`, no admin).
- Dependency pinning with lockfiles; `npm audit` in CI; Dependabot.
- GitHub Actions pinned to commit SHAs.
- Builds are reproducible; no `curl | bash` in CI.
- Logs retained according to Vercel plan; avoid PII.

---

## 15. Incident response

### 15.1 Severity

| Severity | Example | Response |
|---|---|---|
| SEV-1 | Double booking at scale, payment bypass, data breach | Immediate; all hands |
| SEV-2 | Admin takeover, widespread booking failures | <1 hour |
| SEV-3 | Single-account compromise, email outage | <1 day |
| SEV-4 | Minor bug, no data impact | Normal backlog |

### 15.2 Runbook

1. **Detect** — alert, report, or monitoring.
2. **Triage** — severity, scope, affected users.
3. **Contain** — revoke sessions/secrets, disable affected endpoint, block IP/account.
4. **Eradicate** — patch, rotate credentials, invalidate tokens.
5. **Recover** — restore service, verify integrity (no double bookings, payments reconciled).
6. **Notify** — affected users and authorities as required by law (legal counsel).
7. **Post-mortem** — blameless, within 5 business days; action items with owners.

### 15.3 Specific playbooks

| Incident | Immediate actions |
|---|---|
| Suspected payment bypass | Disable payment-session endpoint; validate all recent confirmations; rotate SSLCOMMERZ credentials; notify admin |
| Double booking detected | Freeze affected schedule; run integrity check; contact passengers; manual resolution |
| Admin account takeover | Suspend account, revoke sessions, rotate secrets, review audit logs |
| PII leak | Contain, assess scope, notify per law, preserve evidence |
| Secret committed | Rotate immediately, purge history, audit usage |
| Atlas outage | Status page, retry with backoff, reconcile payments after recovery |

---

## 16. Secure development

- Strict frontend TypeScript and JavaScript Express backend; ESLint security rules.
- Zod at every boundary.
- Code review required for auth, payment, seat allocation, and migrations.
- Unit tests for authz and money math.
- Integration tests against a replica set.
- Concurrency tests for seat allocation.
- Payment sandbox tests for IPN validation and replay.
- Dependency and secret scanning in CI.
- Threat model reviewed when adding a provider or role.
- Penetration test before public launch (recommended).

---

## 17. Residual risks

| Risk | Likelihood | Impact | Acceptance |
|---|---|---|---|
| Staff account takeover (no MFA) | Medium | High | Accepted for MVP; mitigate with lockout/audit; add TOTP next |
| No automatic refunds | High (customer disputes) | High | Business decision; manual offline process; legal review |
| Vercel cron limits | Medium | Low | Lazy expiry preserves correctness |
| Atlas outage | Low | High | Managed backups; status page |
| Seat hoarding via multiple accounts | Medium | Medium | Rate limits, one hold per account, monitoring; add device fingerprint later |
| Email deliverability | Medium | Medium | Verified domain, SPF/DKIM/DMARC, retries |
| No WAF/bot protection at launch | Medium | Medium | Vercel DDoS + rate limits; add Turnstile if abuse appears |

---

## 18. Security checklist

- [ ] Better Auth password hashing (including Argon2id parameters if configured) benchmarked for Vercel.
- [ ] Refresh rotation + reuse detection tested.
- [ ] Access token expiry and signature verified.
- [ ] RBAC matrix covered by tests.
- [ ] Ownership checks on every booking/schedule route.
- [ ] PNR lookup owner-only.
- [ ] Payment amount/currency validated server-side.
- [ ] IPN validation API integrated.
- [ ] Replay/dedupe tested.
- [ ] No card data in logs or DB.
- [ ] Rate limits on auth, booking, payment, webhook.
- [ ] CSRF + Origin checks on cookie routes.
- [ ] CORS allowlist.
- [ ] Security headers and CSP.
- [ ] Audit logging for staff and money actions.
- [ ] PII redaction in logs/Sentry.
- [ ] 1-year retention + anonymisation job.
- [ ] Secrets only in Vercel env.
- [ ] Dependency/secret scanning in CI.
- [ ] Incident runbook documented.
- [ ] Legal review of no-refund policy and retention.

---

*End of Security. Revision 2 reflects the locked MVP. No application code has been written.*
