# AGENTS.md — RTBS

Bangladesh single-operator railway ticketing MVP. Two separate npm projects, **not** a workspace: `web/` (Next.js) and `apps/api/` (Express). The docs describe the approved target; this tree is an in-progress prototype that diverges from them (see "Docs vs code").

## Run and verify

Run each app from its own directory. There is no root `package.json`, lockfile, workspace, or task runner.

```bash
cd apps/api && npm run dev      # Express on http://localhost:5000 (tsx watch)
cd web && npm run dev           # Next.js on http://localhost:3000
```

Checks:

```bash
cd web && npm run lint && npm run typecheck
cd apps/api && npm run typecheck
```

- `web` lint/typecheck and `apps/api` typecheck currently pass. `apps/api` uses a local `sslcommerz-lts` declaration.
- `apps/api` build is broken: `tsc -p tsconfig.build.json` points at a file that does not exist. `npm start` expects `dist/server.js`, which is never produced.
- No tests exist. `apps/api` `npm test` is a stub; `web` has no test script. `packages/shared/`, `tests/`, and `apps/api/scripts/` are empty placeholders. No CI, hooks, migrations, or seed commands.
- Booking, payment, and dashboard flows need both servers running; starting only `web` yields `API_UNAVAILABLE`.

## Environment

- Both apps have their own gitignored `.env`; `.env.example` in each lists every key. API: `MONGODB_URI`, `SSL_COMMERZ_*`, `CLIENT_HOST_URL`, `SERVER_HOST_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `API_INTERNAL_SECRET`. Web: `MONGODB_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `API_URL`, `API_INTERNAL_SECRET`.
- Both hardcode database `railway-tickets-db`; point both `MONGODB_URI` values at the same database. Better Auth owns `user`/`session`; the API only reads `user.role` and writes roles.
- The web server calls the API through `API_URL` (default `http://localhost:5000`). Payment callbacks redirect to `CLIENT_HOST_URL`, which must be reachable by the browser, not just the API.

## Architecture and auth

- `apps/api/src/server.ts` boots on hardcoded port 5000. `src/app.ts` mounts `/api/v1` and the `{ error: { code, message } }` handler. `src/routes/index.ts` is the route map; each module is `route` -> `controller` -> `service` -> `model`.
- Better Auth is mounted in **web** at `/api/auth/[...all]`, not in the API. The API has no session-cookie support; instead the web server mints a 120-second HMAC actor token (`web/lib/api-auth.ts`, `API_INTERNAL_SECRET`) and sends it as `x-rtbs-actor`. `apps/api/src/middleware/auth.ts` verifies it (`requireActor`, `requireRole`) and attaches `{ userId, email, role }` to the request. There is still no Zod, rate limiting, CORS, security headers, or audit log.
- Web server actions (`web/app/**/actions.ts`) derive the actor from `auth.api.getSession({ headers: await headers() })`. Never read role/userId from browser input there.
- The API no longer accepts an `actor` body, `?userId=`, or `?createdByUserId=`. Public routes are train reads and availability; payment callbacks (`/payments/success|fail|cancel|ipn`) are unauthenticated but validated with SSLCOMMERZ. Everything else needs the actor token: `apiRequest` sends it when a Better Auth session exists, and the API answers `401` when it does not. `/payments/init` now checks ownership, `pending_payment` + grace, and an existing paid attempt.
- Web is a client only: `web/lib/*-api.ts` wraps `apiRequest`. Keep fares, availability, roles, and status transitions in the API. Better Auth reading Mongo is the existing exception.
- API success payloads are `{ data }`; `web/lib/api-client.ts` rejects anything else. API errors use `ApiError`.
- Payment `/init` persists an `initiated` payment keyed by `tranId`; `/success` validates with SSLCOMMERZ, checks amount/currency server-side, flips the booking to `payment_confirmed`, and marks the payment `paid`; `/fail` and `/cancel` mark it failed/cancelled. `/ipn` is a redirect stub.
- No seat/segment inventory is implemented. Trains carry `capacity` and coach templates, but bookings do not allocate seats.

## Toolchain quirks

- API is TypeScript ESM (`"type": "module"`). `tsconfig` uses `nodenext`, `rewriteRelativeImportExtensions`, and `erasableSyntaxOnly`: relative imports must end in `.ts`, and enums/namespaces/parameter properties are not allowed. Express 5 forwards rejected async handlers to the error handler.
- Web is Next.js 16 / React 19. Dynamic APIs are async: `await params`, `await searchParams`, `await headers()`; use the generated `PageProps`/`LayoutProps` types.
- `web/AGENTS.md` is generated and re-added by `next dev`; it warns that this Next version differs from training data. Read `web/node_modules/next/dist/docs/` before changing routing or RSC conventions.
- Web style: Tailwind v4, shadcn `base-nova`, `@/*` alias, Prettier with no semicolons. API files use semicolons. Match the existing style; don't reformat across apps.
- UI primitives live in `web/components/ui`; feature components are grouped by feature. `cn` comes from `web/lib/utils.ts`.

## Docs vs code

- `docs/` is the approved product spec. Start with `docs/00-governance/PROJECT_REFERENCE.md`, `PRD.md`, `BUSINESS-RULES.md`, `docs/02-architecture/ARCHITECTURE-REVIEW.md`, then `docs/03-database/`, `docs/04-api/`, and `docs/05-quality/`.
- The docs still say "no application code" and the tracker says 0/86 tasks done, while this tree has code. Do not update progress or approved decisions without evidence and approval.
- Verified divergences: backend language (code is TS; docs leave JS/TS open), auth location (web vs `/api/v1/auth`), auth transport (web-minted HMAC actor token vs documented session/`Authorization: Bearer`), booking statuses (`payment_confirmed` etc. vs `confirmed`/`cancelled`/`expired`), missing segment allocation, missing shared package, missing API input validation/rate limits/security headers/audit log, and no tests. Surface conflicts instead of silently picking a side.
- Preserve IDs (`D-*`, `BR-*`, `FR-*`, `INV-*`, `US-*`, `T-*`, `ST-*`); add rather than renumber. Do not implement deferred `D-19...D-30`.
- Easy-to-break product rules: BDT integer poisha only; `totalMinor = farePerPassengerMinor × passengerCount`; **no refunds** (cancellation releases seats only); 1-4 passengers; 10-minute hold + 2-minute grace capped at departure; booking closes 5 minutes before departure; PNR is 10 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`; roles are `passenger`/`train_operator`/`admin`.
- Segment allocation is `[fromSeq, toSeq)` with conflict predicate `a.fromSeq < b.toSeq && b.fromSeq < a.toSeq`. SSLCOMMERZ is the only payment provider; IPN/validation is authoritative.
- Work one approved `T-###` task at a time and stop when it is verified; don't start the next task unprompted. Update affected docs in the same change. `ST-###` means subtasks in `docs/project-planning/`, but security tests `ST-01...22` in `docs/05-quality/TESTING.md`.
