# Security audit and hardening TODO

> **Status:** working audit — 2026-12-12. This is not an approved product
> decision and does not change the spec in `SECURITY.md`.
> **Scope:** `apps/api`, `web`, dependencies, configuration, and the security
> requirements already approved in this folder.
> **Verdict:** the app is a working prototype, **not deployable**. Better Auth
> still owns sessions in `web`, and the API now verifies a short-lived signed
> actor token instead of trusting browser input (slice 1, 2026-12-12). Payment
> integrity, rate limits, audit logs, indexes, and tests remain open.
>
> **Constraints for this project (user-approved 2026-12-12):** use only the
> stack already installed — Next.js, Express, MongoDB, Better Auth,
> SSLCOMMERZ, Gemini. No Redis/Upstash, no paid SaaS, no new validation or
> security libraries. Where the checklists below mention Zod, Helmet, or
> Upstash, use hand-written validators, explicit response headers, and an
> in-memory limiter instead. Single long-running API instance is assumed for
> now, so in-memory counters are acceptable.

---

## 1. How to read this list

- **P0** — block deployment. These are exploitable privilege escalation,
  PII exposure, or payment-integrity issues.
- **P1** — required before a public launch. Abuse controls, auditability, and
  payment/auth hardening.
- **P2** — hardening and operational readiness.
- Items are written so they can become one approved `T-###` task at a time.
  Do not batch unrelated P0 items into one change.
- Every item needs a verification step (typecheck/lint plus a request-level
  test or manual `curl`).

**Assumption to confirm:** the API port is reachable by clients. In local dev
it is `http://localhost:5000`; `app.listen(5000)` binds the default interface.
If production places the API on a private network with no browser access, the
likelihood drops, but the missing authorization is still a defect.

---

## 2. P0 findings (evidence)

**Status after slice 1 (2026-12-12):** SEC-01, SEC-02, SEC-03, and the API half
of SEC-04/05/06/08/09/10 are implemented. Evidence: `apps/api/src/middleware/auth.ts`
(HMAC verification, `requireActor`, `requireRole`), `apps/api/src/lib/actor.ts`,
`web/lib/api-auth.ts` (token minting from the Better Auth session),
`web/lib/api-client.ts` (sends `x-rtbs-actor`), per-router policies, and the
admin check in `web/app/dashboard/[role]/users/actions.ts`. Verified with
direct requests: protected route without a token `401`, passenger token on an
admin route `403`, tampered/expired/malformed token `401`, forged `actor` body
ignored `401`, operand of public train read `200`.

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| SEC-01 | Critical | The API has no authentication middleware. It never validates a Better Auth session, cookie, or token. | `apps/api/src/app.ts` mounts `/api/v1` directly; no auth middleware anywhere in `apps/api/src`. |
| SEC-02 | Critical | The API has no role/authorization layer. Every route is public. | `apps/api/src/routes/index.ts`; no `requireRole`/`requireAuth` helpers exist. |
| SEC-03 | Critical | Mutating routes trust a self-asserted `actor` body. A caller can claim any `userId`, `email`, and `role`. | `booking.controller.ts#readActor`, `train.controller.ts#readActor`; `booking.service.ts#loadPassengerActor` only checks that the claimed user exists and is a passenger. |
| SEC-04 | Critical | Read routes trust `?userId=` / `?createdByUserId=`. Any caller can read another account's bookings or an operator's stats. | `booking.controller.ts` (`getBookingCount`, `getActiveBooking`, `listBookings`, `getBooking`), `stats.controller.ts`. |
| SEC-05 | Critical | `GET /api/v1/admin/users` exposes names and emails to anyone. | `user.controller.ts#getAllUsers`, `user.route.ts`. |
| SEC-06 | Critical | `PATCH /api/v1/admin/users/:userId/role` has no caller check. Anyone can promote any account (including themselves) to `admin`; the last-admin guard is the only constraint. | `user.controller.ts#updateUserRole`, `user.service.ts#updateUserRole`; no actor parameter at all. |
| SEC-07 | Critical | `POST /api/v1/trains`, `PATCH /:id`, and `DELETE /:id` accept `actor.role = "admin"` from the body. Anyone can delete or edit any train by claiming admin. | `train.controller.ts#readActor`, `train.service.ts#assertCanManage` (admin bypass). |
| SEC-08 | Critical | `POST /api/v1/bookings` accepts any passenger `userId`; `GET /bookings?userId=...`, `GET /bookings/:id?userId=...`, `/count`, `/active`, and `/bookings/train/:trainId` return PII without an ownership check tied to a session. | `booking.controller.ts`, `booking.service.ts`; `web/lib/bookings-api.ts` passes `userId` in the query string. |
| SEC-09 | Critical | `GET /api/v1/payments` returns every payment record, including `tranId`, `bookingId`, `userId`, amounts, and validation data. | `payment.controller.ts#getAllPayments`, `payment.service.ts#loadAllPayments`. |
| SEC-10 | Critical | `POST /api/v1/payments/init` accepts any `bookingId`, has no ownership check, and has no payable-state check. It can start a second payment for a confirmed/expired booking or for somebody else's booking. | `payment.route.ts` lines 24–47; the code itself has `TODO: verify the caller owns this booking and that it is still payable.` |
| SEC-11 | Critical | `POST /api/v1/chat` accepts an optional `actor.userId` from the caller. Anyone who knows an account id can ask the assistant for that account's PNRs and transaction IDs. | `chat.controller.ts#readActorUserId`, `chat.service.ts#createChat`, `chat-data.ts#loadChatActor`. |
| SEC-12 | High | The admin-only users page has a server action with no admin check. The action's own comment says role-based access is "intentionally not enforced yet." | `web/app/dashboard/[role]/users/actions.ts` lines 13–19. |
| SEC-13 | High | Payment confirmation is only reachable through the browser redirect (`/success`). `/ipn` is a redirect stub, so a payment that succeeds without the browser returning is never confirmed. | `payment.route.ts` `/success`, `/ipn` lines 351–353; `SECURITY.md` §7.3–7.4. |
| SEC-14 | High | Payment callbacks are not fully bound or idempotent: `/success` does not require a stored payment with the matching `tranId`/`bookingId`, does not reject an already-paid payment, and `/fail`/`/cancel` accept any `tran_id` and mark it failed/cancelled. | `payment.route.ts` `/success` lines 239–264, `/fail`, `/cancel`. |
| SEC-15 | High | No rate limits, CORS policy, security headers, CSP, or explicit body-size limits. `cors` is installed but never imported. | `apps/api/src/app.ts`; `web/next.config.ts` is empty; `package.json` has `cors` but no usage. |
| SEC-16 | High | Better Auth is configured without email verification, password blocklist, lockout, explicit session lifetimes, or trusted-origin configuration. Staff promotion does not force a password reset. | `web/lib/auth.ts`; `SECURITY.md` §5.1–5.2. |
| SEC-17 | High | No audit log exists for role changes, train changes, booking/PII views, or payment resolution. | No `audit` collection or middleware in `apps/api/src`. |
| SEC-18 | High | No unique indexes for PNR, `tranId`, or payment event keys, and no transaction/atomic guard for "one active hold" or "last admin." Concurrent requests can create duplicates or demote the last two admins. | No `createIndex` anywhere; `booking.service.ts#allocatePnr` is check-then-insert; `user.service.ts` counts admins then updates. |
| SEC-19 | High | `apps/api` build is broken (`tsconfig.build.json` is missing, `dist/server.js` is never produced). `npm audit --omit=dev` reports 2 high vulnerabilities through `sslcommerz-lts` → `form-data@2.5.5` with no automatic fix. | `apps/api/package.json` `build`/`start`; `npm audit` output. |

---

## 3. P0 checklist

### SEC-01 — Authenticate API requests

- [x] Choose and document the auth transport between `web` and `apps/api`
      (forward the Better Auth session cookie to the API, or mint a
      short-lived signed actor token in the web server action, or move the
      Better Auth session verifier into a shared package). Chosen: a 120-second
      HMAC actor token minted by the web server with `API_INTERNAL_SECRET`.
- [x] Add a single `requireSession` middleware that validates the session on
      every non-public route and attaches `{ userId, role, email }` to the
      request. Do not accept role/user id from `req.body` or `req.query`.
      Implemented as `requireActor` in `apps/api/src/middleware/auth.ts`.
- [ ] Re-read the role from MongoDB for sensitive actions so a stale session
      cannot keep staff privileges after a demotion. (The token TTL is 120 s and
      role changes revoke sessions, but a re-read is still the safe fix.)
- [x] Serve the Better Auth session from a signed cookie cache so the dashboard
      layout, the page, and every `apiRequest` stop making a MongoDB round trip
      per read (`web/lib/auth.ts`, `cookieCache`, `maxAge: 60`). Tradeoff: a
      revoked session or a changed role still resolves from the cache for up to
      60 s, because revocation cannot delete a cookie that was already issued —
      this is why `maxAge` is 60 s and not the 300 s default. Measured
      2026-12-13: `GET /api/auth/get-session` 181 ms → 32 ms.
- [x] Resolve the session through one memoized helper instead of calling
      `auth.api.getSession` at each site (`web/lib/session.ts`, `React.cache`),
      so the layout, the page, and every server-side API call share one
      resolution per render. Measured 2026-12-13 with the cookie cache stripped
      to force the database path: `/dashboard/admin` 396 ms → 278 ms.
- [x] Return `401` for missing/invalid sessions and a consistent
      `{ error: { code, message } }` envelope.
- [x] Make the web `apiRequest` helper forward the credential; keep the
      credential server-side only.
- **Done when:** an unauthenticated request to every protected route returns
  `401`, and an authenticated passenger cannot reach admin/operator routes.
  (Met: verified 2026-12-12 for `/bookings`, `/admin/users`, `/stats/overview`,
  `/payments`, `/chat`.)

### SEC-02 — Declare role requirements per route

- [x] Add a route policy table (public, passenger, train_operator, admin) and
      apply it in `routes/index.ts` or each router.
- [x] Deny by default; make public only `GET /trains`, train search,
      `GET /availability`, and payment callbacks that are validated by
      SSLCOMMERZ.
- [x] Protect `GET /admin/users`, `PATCH /admin/users/:id/role`,
      `GET /payments`, `GET /stats/overview`, `GET /bookings/train/:trainId`,
      and all mutations.
- [ ] Cover the route matrix with automated tests (see `ST-01`, `ST-02`). Only
      manual `curl`/fetch checks exist so far.

### SEC-03 — Remove self-asserted identity from the API contract

- [x] Delete `actor` from booking/train request bodies and from the web
      `lib/*-api.ts` payloads.
- [x] Delete `?userId=` / `?createdByUserId=` from read routes; derive the
      caller from the session.
- [x] Update `docs/04-api/API.md` and `web/lib/*-api.ts` in the same change.
- **Done when:** no controller reads identity or role from request input.
  (Met: no `actor`, `?userId=`, or `?createdByUserId=` remain in
  `apps/api/src` or `web/lib`.)

### SEC-04 — Protect user administration

- [x] `GET /admin/users` and `PATCH /admin/users/:id/role` require an admin
      session.
- [ ] Keep the last-admin guard, but make it atomic (transaction or a
      conditional update) and audit the change.
- [ ] Reject self-demotion if it would leave no admin.
- [ ] On promotion to staff, require/force a 12+ character password reset and
      revoke existing sessions (already partially implemented for sessions).
- [x] Add the admin check inside `web/.../users/actions.ts` as defense in
      depth; never rely on the page guard alone.
- **Done when:** a passenger cannot list users or change any role, even by
  invoking the server action directly or calling the API.

### SEC-05 — Fix booking IDOR and PII exposure

- [x] `GET /bookings`, `/count`, `/active`, `/:id`, and `/train/:trainId` use
      the session subject, not a query id.
- [x] A passenger may read only their own bookings; an operator only bookings
      for trains they created; an admin may read any booking.
- [x] Return `404` for objects the caller should not know exist (keep the
      existing owner-404 behavior).
- [x] Keep `POST /bookings` passenger-only and ignore any client-supplied
      `userId`/`email`/`role`.
- **Done when:** `ST-03` and `ST-04` pass, and the web booking pages still
  load with the session-derived id. (Manual checks pass; automated tests
  still missing.)

### SEC-06 — Protect payment reads and initiation

- [x] `GET /payments` requires admin (or a scoped operator read if the
      product needs it); never return the full collection to a passenger.
- [x] `POST /payments/init` requires a passenger session, verifies
      `booking.userId === session.userId`, and verifies the booking is
      `pending_payment` inside its payment grace and before departure.
- [x] Reject initiation when a paid/pending payment already exists for the
      booking. (Rejects when a `paid` payment exists; a second `initiated`
      attempt is still allowed so a retry can work.)
- [x] Re-read the amount and currency from the booking; never accept client
      amounts.
- [x] Make `tranId` a full random value (e.g. UUID) rather than a short
      timestamp-derived suffix.
- **Done when:** a passenger cannot init or read another passenger's payment,
  and a confirmed/expired booking cannot start a checkout.

### SEC-07 — Make IPN/validation authoritative

- [ ] Implement `POST /payments/ipn` with: bounded form parsing, dedupe on
      `tran_id + val_id + status`, SSLCOMMERZ validation, stored-payment
      lookup, amount/currency check in integer poisha, and a transaction.
- [ ] Require the validation `tran_id` to match the stored payment and the
      stored payment's `bookingId` to match the booking being confirmed.
- [ ] Reject/skip an already-paid payment; flag duplicate or late payments
      instead of confirming them.
- [ ] Make `/success` a redirect/reconciliation path only; confirmation must
      happen through the validated IPN (or a shared validated handler).
- [ ] Validate `/fail` and `/cancel` payloads or treat them as informational
      only; do not let an arbitrary `tran_id` change payment state.
- [ ] Add a `payment_events` record (or equivalent) with a unique event key.
- **Done when:** `ST-13`/`ST-14` pass and a browser-only return cannot leave a
  paid booking unconfirmed.

### SEC-08 — Scope chat to the real session

- [x] Remove `actor` from the chat request body; derive the account from the
      session. Keep the client payload to `{ message, history? }`.
- [x] Keep role scoping server-side (`passenger` own records, operator own
      trains, admin platform).
- [ ] Add rate limits and a maximum history length (already capped at 8 turns).
- [ ] Decide whether account records may be sent to Gemini; if not, redact
      names/emails or disable account-data injection for chat.
- [ ] Set a retention policy/TTL for the `chats` collection; do not store PII
      indefinitely.
- **Done when:** supplying another user's id to `/chat` cannot return that
  user's PNR or transaction id.

### SEC-09 — Protect train mutations

- [x] Derive the actor from the session; delete `actor` from the train body.
- [x] Admin may manage all trains; an operator may manage only trains where
      `createdByUserId === session.userId`.
- [x] Do not let an operator change `createdByUserId`/`operatorUserId` to
      another account.
- [ ] Audit create/update/delete.
- **Done when:** `ST-02` passes and a passenger cannot call train mutations.

### SEC-10 — Scope stats to the caller

- [x] Derive operator scope from the session; admin gets platform scope.
- [x] Remove `?createdByUserId=` from the public contract, or accept it only
      for admins.
- **Done when:** an operator cannot read another operator's or the platform's
  overview by changing the query string.

### SEC-11 — Harden web server actions

- [x] Add an admin check to `users/actions.ts`.
- [ ] Re-check booking ownership inside `payment/actions.ts` before init (in
      addition to the API check). The API now enforces ownership, so the web
      layer only needs to avoid leaking the raw error.
- [ ] Re-check role and ownership in every server action; treat the page/layout
      guard as UX, not authorization.
- [ ] Keep `revalidatePath` calls scoped to the actor's own pages.
- **Done when:** invoking an action directly with a passenger session cannot
  change a role, pay for another booking, or manage a train.

### SEC-12 — Add CORS, CSRF/origin checks, and body limits

- [ ] Configure CORS with exactly `WEB_ORIGIN`; no wildcard; credentials only
      if cookies are used.
- [ ] Add an Origin check for state-changing requests if the API is
      cookie-authenticated.
- [ ] Set `express.json({ limit: "100kb" })` (10kb for auth/payment callbacks)
      and remove the duplicate `express.urlencoded` registration.
- [ ] Add `app.set("trust proxy", ...)` only for a known proxy topology.
- **Done when:** `ST-09` passes and a forged cross-origin mutation is
  rejected.

### SEC-13 — Add security headers and CSP

- [ ] Set the API security headers explicitly in `app.ts` (no `helmet`
      dependency): HSTS, `X-Content-Type-Options: nosniff`,
      `Referrer-Policy`, `Permissions-Policy`, and a
      `Content-Security-Policy` with `frame-ancestors 'none'`.
- [ ] Add headers/CSP in `web/next.config.ts` (`default-src 'self'`,
      `frame-ancestors 'none'`, restricted `connect-src`/`img-src`).
- [ ] Verify the CSP does not break Better Auth or SSLCOMMERZ redirects.
- **Done when:** `ST-10` passes and the app renders with no CSP violations in
  the browser console.

### SEC-14 — Fix the build and dependency risk

- [ ] Add a real `apps/api/tsconfig.build.json` (emit ESM to `dist/`) or change
      `build`/`start` to a working runner; verify `npm run build && npm start`.
- [ ] Add an `overrides` entry (or a patched dependency) to move `form-data`
      to a fixed version, then re-run `npm audit --omit=dev` and the SSLCOMMERZ
      sandbox init.
- [ ] If the vulnerability cannot be fixed, document the accepted risk and
      compensating control in this file and `SECURITY.md`.
- [x] Add `.env.example` files with every required variable and no secrets.
- **Done when:** the API builds and starts from a clean checkout, and the audit
  result is either clean or explicitly accepted.

---

## 4. P1 checklist

### SEC-15 — Rate limiting and lockout

- [ ] Add per-IP and per-account limits for login/register, booking, payment
      init/callbacks, chat, and staff reads (`SECURITY.md` §11).
- [ ] Use an in-memory limiter in the API module scope (single instance is
      assumed); fail closed for auth/payment. Move counters to a Mongo
      collection only if the API is scaled out.
- [ ] Return `429` with `Retry-After`; add the 5-failures/15-minute lockout.
- [ ] Add a booking limit (10/min/user) and PNR lookup limit (60/hour/user).
- **Done when:** `ST-05`, `ST-06`, and `ST-19` pass.

### SEC-16 — Input validation

- [ ] Add a hand-written validator per body/query/path (no new libraries), with
      the same guarantees as the documented Zod schemas. Reject unknown fields
      on sensitive routes.
- [ ] Reject keys starting with `$` and never interpolate user input into
      query operators.
- [ ] Validate `ObjectId` inputs before use (mostly done; make it consistent).
- [ ] Bound every list query (already `limit(500)` in places; make it
      explicit and documented).
- **Done when:** `ST-11` passes and malformed bodies return `400` with the
  documented error envelope.

### SEC-17 — Audit logging

- [ ] Create an append-only `audit_logs` collection with actor, role, action,
      entity, redacted before/after, reason, request id, hashed IP, user agent,
      timestamp.
- [ ] Write audit rows for role changes, train create/update/delete, booking
      create/confirm/cancel, staff PII views, and payment flag/resolution.
- [ ] Fail the action if the audit write fails (or use a transaction).
- [ ] Add an admin-only viewer.
- **Done when:** `ST-21` passes and a role change leaves an audit row.

### SEC-18 — PII-safe logging and error handling

- [ ] Add request IDs and structured logs; never log passwords, tokens, full
      emails/phones, raw auth bodies, or raw payment payloads.
- [ ] Redact errors before `console.error`; keep the generic 500 response.
- [ ] Ensure `requestId` is returned to the client for support.
- **Done when:** `ST-16` passes and logs contain no PII/secrets.

### SEC-19 — Unique indexes and race conditions

- [ ] Add unique indexes for `bookings.pnr`, `payments.tranId`, and the
      payment event key; add useful query indexes (`bookings.userId`,
      `bookings.trainId`, `payments.bookingId`).
- [ ] Make PNR allocation retry on duplicate-key errors.
- [ ] Make "one active hold" atomic (partial unique index or transaction), and
      add a concurrency test.
- [ ] Make the last-admin check atomic.
- **Done when:** two concurrent holds/PNRs/payments cannot both succeed, and
  the last admin cannot be demoted.

### SEC-20 — Payment model and operations

- [ ] Add `flagged` to `PaymentStatus` and use `flaggedReason` for
      duplicate/late/ambiguous payments.
- [ ] Add admin resolution with a required note and audit row.
- [ ] Add the reconciliation job (`CRON_SECRET`, constant-time compare) for
      pending payments older than 10 minutes.
- [ ] Do not expose `validation.valId` or raw gateway payloads in public
      responses.
- **Done when:** a late/duplicate payment is flagged, not confirmed, and an
  admin can resolve it with an audit trail.

### SEC-21 — Better Auth hardening

- [ ] Enable email verification before booking; configure the email sender.
- [ ] Add the 8–128 character policy, common-password blocklist, and staff
      12+ policy; consider Argon2id as required by `SECURITY.md`.
- [ ] Configure session lifetimes (passenger 30 days, staff 8 hours), secure
      cookies, `SameSite=Lax`, and `trustedOrigins`.
- [ ] Add password reset (single-use, 30 minutes, revokes sessions).
- [ ] On staff promotion, force a password reset and revoke sessions.
- [ ] Decide whether duplicate-email registration errors are acceptable; if
      not, add anti-enumeration and rate limiting.
- **Done when:** `ST-05`, `ST-07`, `ST-20`, and `ST-22` pass.

### SEC-22 — Chat/privacy follow-ups

- [ ] Add TTL/retention for chats and account-data lookups.
- [ ] Add prompt-injection tests (history/message attempts to change scope).
- [ ] Confirm the Gemini data-processing terms and whether PII may be sent.
- [ ] Add a per-user chat rate limit and a maximum input/history size (already
      partially present).
- **Done when:** account data cannot be requested for another user and chat
  records expire per policy.

---

## 5. P2 checklist

- [ ] Add `ST-01`–`ST-22` as automated API/security tests; add a smoke test
      for every route's auth requirement.
- [ ] Add CI (lint, typecheck, build, audit, secret scan) and Dependabot.
- [ ] Add `gitleaks`/GitHub secret scanning; confirm `.env` stays ignored.
- [ ] Add a health endpoint that exposes no version/secrets.
- [ ] Add monitoring/alerts for auth failures, payment mismatches, and
      unusual admin activity.
- [ ] Add the 1-year retention/anonymisation job (`D-15`).
- [ ] Review open redirects (`/login?redirect=`) and image URLs on avatars
      (validate scheme/host or proxy them).
- [ ] Confirm `Cache-Control: no-store` for all PII responses.
- [x] Cache public train reads for 30 s in-process and advertise the same
      window: `apps/api/src/lib/ttl-cache.ts`, the list/detail reads in
      `train.service.ts`, and `train.controller.ts`. The key is the normalized
      origin/destination/date triple, `GET /trains/{id}` is keyed by train id,
      `GET /trains/mine` stays `private, no-store`, and create/update/delete
      clear the train keys so staff edits show up immediately. Measured
      2026-12-13 (dev server): warm list 6-10 ms vs 55-87 ms cold, detail
      4 ms vs 151 ms, and a request 31 s later paid the database again.
- [x] Compress API responses with brotli/gzip and `Vary: Accept-Encoding`
      (`apps/api/src/middleware/compress.ts`, mounted in `app.ts`). No new
      dependency: Node `zlib` over the buffered body at `res.end`. Small bodies,
      `204`/`304`, and `HEAD` stay plain. Measured 2026-12-13: `GET /trains`
      9537 B → 1153 B brotli / 1283 B gzip, `GET /bookings/all?pageSize=5`
      4322 B → 1265 B, with no measurable latency change on a warm cache.
- [ ] Align docs with reality: auth location (`web` vs `/api/v1/auth`), booking
      status names, `/ipn` behavior, and the missing shared package.
- [ ] Add load tests for the auth/payment/booking paths (k6).

---

## 6. Suggested order of work

1. **Auth boundary:** SEC-01 + SEC-02 + SEC-03 + SEC-11 (one reviewed change).
2. **Remove IDOR:** SEC-04 + SEC-05 + SEC-09 + SEC-10 + SEC-08.
3. **Payment integrity:** SEC-06 + SEC-07 + SEC-14.
4. **Edge controls:** SEC-12 + SEC-13 + SEC-15.
5. **Durability:** SEC-17 + SEC-18 + SEC-19 + SEC-20.
6. **Auth hardening:** SEC-16 + SEC-21.
7. **Build, tests, CI:** SEC-14 + P2.

Stop after each item and verify it. Do not start the next item without
approval; this matches the repo rule of one approved `T-###` task at a time.

---

## 7. Verification commands

```bash
# web
cd web && npm run lint && npm run typecheck

# performance (after every performance-relevant change; see
# docs/05-quality/PERFORMANCE-BASELINE.md)
cd apps/api && node scripts/perf-probe.mjs --runs=10

# api (typecheck works; build is broken until SEC-14)
cd apps/api && npm run typecheck

# dependency risk
cd apps/api && npm audit --omit=dev
cd web && npm audit --omit=dev
```

Manual checks (auth boundary implemented 2026-12-12; re-run after any change):

```bash
# unauthenticated protected route -> 401
curl -i http://localhost:5000/api/v1/admin/users

# public train read -> 200
curl -i http://localhost:5000/api/v1/trains

# passenger token -> 403 on an admin route
# operator token -> 403 on GET /payments
# tampered/expired/malformed token -> 401
# forged `actor` in a booking/chat body -> still 401 without a valid token

# passenger -> 404 for another passenger's booking id
# passenger -> 409 BOOKING_NOT_PAYABLE for an expired hold
```

The `x-rtbs-actor` token is HS256: `base64url(JSON payload)` + "." +
`base64url(HMAC-SHA256(payload, API_INTERNAL_SECRET))`; payload
`{ userId, email, role, aud: "rtbs-api", iat, exp }`.

---

## 8. Decisions needed before implementation

1. ~~**Auth transport:**~~ Resolved: the web server mints a 120-second HMAC
   actor token (`API_INTERNAL_SECRET`) after Better Auth validates the session;
   the API verifies it. The browser never sees the token.
2. **Network boundary:** is the API publicly reachable, or only callable from
   the web server? This affects urgency but not the fix. (The API now rejects
   unauthenticated calls either way.)
3. ~~**Rate-limit store:**~~ Resolved: in-memory per the no-new-tech
   constraint; move to Mongo only if the API is scaled out.
4. **Chat PII:** may account records be sent to Gemini? If not, disable or
   redact the account-data injection.
5. **Email verification:** enable now or defer with a documented residual risk.
6. **Payment authority:** implement the validated IPN as the only confirmation
   path, and demote `/success` to a redirect/reconciliation view.

---

## 9. Known docs/code divergences relevant to security

- Docs put auth at `/api/v1/auth`; code uses Better Auth in `web` at
  `/api/auth/[...all]`, and the API accepts a signed actor token instead of a
  session.
- Docs require `confirmed`/`cancelled`/`expired`; code uses
  `payment_confirmed`/`payment_cancelled`/`payment_expired`.
- Docs require the API to validate sessions; code validates a web-minted actor
  token instead, with no per-request role re-read from MongoDB.
- `web/lib/auth.ts` serves Better Auth sessions from a signed cookie cache for up
  to 60 s, so a read inside that window is not checked against the `session`
  collection; revocation takes effect when the cache expires, on sign-out, or
  when the client refreshes the cookie.
- Docs require Zod, rate limits, audit logs, and IPN authority; none are
  implemented.
- Docs require email verification; `web/lib/auth.ts` disables it.
- `PaymentStatus` has no `flagged` member although the model has
  `flaggedReason`.
- No tests/CI exist, so none of the `ST-*` checks currently run.
