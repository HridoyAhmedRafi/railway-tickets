# Technology Stack

> **Project:** Railway Ticket Booking System (RTBS) - Bangladesh MVP
> **Status:** Recommended stack - approval required
> **Related:** [Project Reference](../00-governance/PROJECT_REFERENCE.md) · [System Architecture](SYSTEM-ARCHITECTURE.md) · [Architecture](ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Testing](../05-quality/TESTING.md)

---

## 1. Final recommendation

Use a **small modular monolith** with separately deployed applications:

- **Frontend:** Next.js App Router + React + strict TypeScript.
- **Backend:** Node.js + Express.js + TypeScript.
- **Database:** MongoDB Atlas replica set with the native MongoDB Node.js driver.
- **API contracts:** Zod validation and an exported OpenAPI 3.1 document.
- **Authentication:** Better Auth for email/password registration, verification, password reset, secure sessions, and rotating credential/session lifecycles.
- **Payments:** SSLCOMMERZ hosted checkout.
- **Email:** Provider-neutral transactional email adapter; provider selection remains unresolved.
- **Files and images:** No file-storage service for MVP.
- **Rate limiting:** Upstash Redis REST-compatible integration.
- **Testing:** Vitest, Supertest, mongodb-memory-server replica set, Playwright, axe-core, k6.
- **Hosting:** Two independently deployable Vercel projects plus MongoDB Atlas.
- **Monitoring:** Sentry plus structured Vercel/Atlas logs and a `/health` endpoint.

This stack is intentionally conservative. It avoids microservices, a dedicated worker, an ODM, a queue, Redis as inventory locking, and unnecessary provider abstractions.

---

## 2. Version policy

Version selections should favor maintained stable releases and lock exact versions in the repository lockfile.

| Component | Recommended baseline |
|---|---|
| Node.js | 22 LTS or the newest approved LTS |
| Better Auth | Latest stable maintained release compatible with MongoDB, Express, and the selected frontend version |
| Next.js | Latest maintained stable 15+ release compatible with the selected React version |
| React | 19.x |
| Express | 5.x |
| MongoDB | 7.x development baseline; production Atlas version selected by the approved Atlas tier |
| MongoDB Node.js driver | 6.x |
| Zod | 3.x or 4.x, selected consistently for runtime and OpenAPI generation |
| Vitest | 2.x or a compatible maintained release |
| Playwright | Latest stable maintained release |
| Tailwind CSS | 4.x or the latest maintained release compatible with Next.js |
| Radix UI / shadcn-style components | Pin only components actually used |
| Jest | Not needed if Vitest covers unit/integration/contract tests |
| MongoDB in-memory test server | Latest release supporting the required replica-set behavior |

Exact patch versions must be selected during Phase 0 with `npm audit`, engine compatibility, and lockfile validation.

---

## 3. Frontend

### Recommended

**Next.js App Router + React + strict TypeScript + Tailwind CSS.**

Use accessible headless primitives for dialogs, menus, tabs, and form controls. Radix UI is preferred over a large component framework. Reuse a small set of application components only when they reduce repeated UI logic.

### Why it fits

- Matches the approved Vercel deployment target.
- App Router supports layouts, protected routes, server and client components, and static assets.
- Strict TypeScript provides a separate frontend type-safety boundary.
- Tailwind is lightweight, responsive, and suitable for the current UI scale.
- Radix-style primitives improve keyboard behavior and accessibility.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| React with Vite | Valid and simpler, but does not align with the existing Next.js/Vercel decision |
| Vue/Nuxt | Larger migration cost; no approval or existing implementation reason |
| Angular | Too much framework and operational weight for this team |
| Large UI kit | Adds styling, bundle, update, and accessibility constraints |

### Advantages

- Strong routing and server-rendering support.
- Independent frontend deployment.
- Good developer ecosystem and Vercel integration.
- Strict API contract consumption through TypeScript/Zod generated types.

### Disadvantages

- App Router and server/client component boundaries add learning and state-management considerations.
- Separate frontend/backend origin requires explicit CORS and CSRF handling.
- Next.js upgrades can require migration work.

### Integration requirements

- `NEXT_PUBLIC_API_BASE_URL` points to the separately deployed Express API.
- CORS allows only `WEB_ORIGIN`.
- Access tokens are kept in memory and refresh cookies are HttpOnly.
- Shared route and DTO contracts come from `packages/shared`.

### Cost

Suitable for Vercel preview and production projects. Cost is primarily build, bandwidth, and function usage. Static assets and normal Next.js rendering should remain in the least-cost supported tier until measured traffic requires more.

---

## 4. Backend runtime and framework

### Recommended

**Node.js + Express.js + TypeScript.**

Use CommonJS or ES modules consistently, not a mixed module style. Deploy the Express app as a Vercel serverless function behind a separate project. Keep the module boundary modular, but do not split deployed services.

### Why it fits

- Matches the explicit backend language decision and approved architecture.
- Express is small, proven, and sufficient for HTTP, webhooks, middleware, and cron endpoints.
- TypeScript provides compile-time and shared-contract safety across the backend.
- A modular monolith keeps one database transaction boundary and avoids distributed service complexity.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| NestJS | More structure and dependencies; not justified for a small modular monolith |
| Fastify | Strong performance, but Express is already approved and has sufficient pilot throughput |
| Hono | Smaller serverless framework, but introduces unnecessary migration from the approved Express design |
| Long-running VPS/container | Higher operational cost; Vercel serverless is the locked hosting decision |

### Advantages

- Minimal framework overhead.
- Easy integration with MongoDB, Zod, provider adapters, cron, and test tools.
- Single Express deployment is easy to operate and debug.

### Disadvantages

- TypeScript still requires strict configuration, Zod runtime boundaries, and tests.
- Express does not provide Nest-style dependency injection or module enforcement.
- Serverless cold starts and function-duration limits require short transactions and bounded batches.

### Required dependencies

Examples of required package categories:

- `express`
- `mongodb`
- `better-auth`
- `zod`
- `argon2`
- `jose`
- `pino`
- MongoDB and HTTP test libraries
- Provider and email HTTP adapters
- Security headers and CORS middleware

No framework or ORM dependency should be added unless it directly replaces a documented need.

### Cost

Serverless Express is appropriate for the pilot scale. Cost risk comes mainly from function duration and high outbound webhook traffic, not framework choice.

---

## 5. Database

### Recommended

**MongoDB Atlas replica set + native MongoDB Node.js driver.**

Do not use Mongoose or a second data-access abstraction for MVP. The native driver provides precise control of transactions, conditional updates, read/write concern, projections, and retry behavior.

### Why it fits

- MongoDB transactions support atomic booking, payment confirmation, and cancellation operations.
- Embedded seat allocations provide the segment-based concurrency boundary.
- The document model fits snapshots of routes, schedules, bookings, passengers, and payment evidence.
- Atlas provides PITR, managed replica sets, TLS, backups, monitoring, and scaling.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| PostgreSQL | Strong relational integrity, but it would add different join and seat-lease modeling without a requirement benefit |
| MongoDB with Mongoose | Convenient schemas, but redundant for strict Zod boundaries and less direct for conditional seat updates |
| Redis as primary inventory | Not durable enough for the documented system-of-record and would add complexity |

### Required modeling

- Store money as integer poisha.
- Store timestamps in UTC.
- Store route and schedule snapshots.
- Store held allocations inside seat documents.
- Use one conditional update plus overlap predicate for concurrent seat allocation.
- Create unique PNR, payment, seat identity, and idempotency indexes.
- Use TTL indexes for transient data, while lazy grace checks remain authoritative.

### Advantages

- Flexible documents for snapshot-heavy business models.
- Strong transaction support on a replica set.
- Native fit for per-seat conditional writes.
- Managed backups and replication.

### Disadvantages

- Document-array growth can require pruning and cleanup.
- Transactions are less forgiving than simple single-document operations.
- Poor indexes or long transactions can increase write conflicts.
- MongoDB reporting can require a read-model or aggregation strategy later.

### Cost

M10 is the documented baseline for staging and production. Local Docker replica set and `mongodb-memory-server` replica set are used for development and CI. Atlas PITR and backup retention must be configured and costed before launch.

---

## 6. Authentication and authorization

### Recommended

**Better Auth with the MongoDB adapter, mounted on the Express API and called by the Next.js frontend.**

Use Better Auth for credential storage, email verification, password reset, session cookies, session rotation, and logout. Retain RTBS application authorization as an explicit Express middleware: role and status come from the authenticated user record, and ownership is checked at each resource boundary.

### Why it fits

- Matches the approved email/password, verification, reset, role, and staff-promotion flows.
- Avoids duplicating password hashing, session primitives, token families, and account lifecycle code.
- Supports a MongoDB database adapter, so authentication state remains in Atlas.
- Works with a separately deployed frontend and Express backend through HTTP auth handlers and typed clients.
- Keeps passwords, account credentials, and sessions out of custom controllers.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| Auth0/Clerk | Useful identity platforms, but additional SaaS cost and integration are not justified for this MVP |
| Custom JWT and refresh-token implementation | Replaces mature auth primitives with unnecessary security-critical custom code |
| Passport alone | Middleware-only approach would still require session, verification, reset, and credential lifecycle implementation |
| NextAuth/Auth.js on a separate backend | Credential and session management could diverge from Express ownership; no advantage over Better Auth here |

### Advantages

- Centralized authentication lifecycle.
- Strong defaults for credential and session security.
- MongoDB adapter and server-side session validation.
- Separate Next.js and Express deployments remain supported.
- Easier to extend with MFA or social providers post-MVP.

### Disadvantages

- Better Auth behavior and MongoDB collection names must be explicitly configured and tested.
- Cookie, bearer, CORS, CSRF, and trusted-origin settings must match the separate origins.
- Better Auth session semantics must be mapped to the approved 15-minute access-token and staff lifetime contract.
- Password rehashing, staff lockout, role promotion, and absolute lifetime may require RTBS hooks/plugins.
- Better Auth upgrades can change auth APIs and require migration review.

### Integration requirements

- Mount Better Auth under `/api/v1/auth` in Express using its Node/Express adapter.
- Configure the MongoDB adapter and trusted frontend origin.
- Configure Better Auth secret and environment values in the API project only.
- Use the Better Auth server/client library for the frontend and authenticated API calls.
- Preserve the RTBS `passenger`, `train_operator`, and `admin` role fields and `suspended` status.
- Configure or map email verification and password-reset emails to the transactional email outbox.
- Enforce one of the approved access/session models:
  - short-lived bearer access token with refreshable HttpOnly cookie, or
  - Better Auth session cookie with server-side expiry and role checks.
- This access/session mapping must be explicitly approved before implementation.
- Staff sessions must not exceed 8 hours absolute lifetime.
- Password reset and role promotion must revoke relevant sessions.
- CSRF, Origin, Secure, and SameSite settings must be tested for refresh/logout routes.
- Re-read role/status for staff-sensitive endpoints.

---

## 7. Payment gateway

### Recommended

**SSLCOMMERZ hosted checkout.**

Use a server-side payment adapter with initialization, validation/query, status mapping, and reconciliation methods.

### Why it fits

- It is the approved and documented provider.
- Hosted checkout keeps card and wallet data outside RTBS.
- The validation API provides authoritative payment evidence.
- It supports the Bangladesh payment methods required by the MVP.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| Stripe | Not selected by the business; introduces a different market/payment model |
| Razorpay | Not approved for Bangladesh or the locked payment scope |
| Custom card collection | Unnecessary PCI scope and prohibited by the requirements |

### Advantages

- Simplified PCI scope.
- No card data in RTBS.
- Server-calculated totals prevent browser amount tampering.

### Disadvantages

- Sandbox behavior and IPN quirks require reconciliation.
- Provider delays can leave a booking pending.
- Mismatch and duplicate payments require manual resolution.
- SSLCOMMERZ merchant fees and sandbox/live credentials are operational dependencies.

### Integration requirements

- Create and persist payment attempts before or as close as possible to provider initiation.
- Generate unique `tran_id` values.
- Validate `val_id`, amount, currency, and provider status.
- Deduplicate payment events.
- Never change state in browser redirect endpoints.
- Reconcile pending payments on a cron schedule.

### Cost

Merchant fees and settlement terms are provider-specific. Sandbox use should be isolated from CI and live credentials. Atlas and Vercel remain the main RTBS infrastructure costs.

---

## 8. Email and notifications

### Recommended

**Provider-neutral email adapter, without an approved provider default.**

The implementation should expose a small send interface and persist email jobs in `email_outbox`.

### Why it fits

- Email is the only notification channel required.
- Provider selection is still unresolved in D-28.
- An adapter prevents the booking and outbox modules from depending on a provider SDK.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| Resend SDK | Removed until provider approval |
| Direct SMTP | More operational maintenance and weaker deliverability tooling |
| SMS/WhatsApp | Deferred/out of scope |

### Advantages

- Provider can be selected later without booking logic changes.
- Transactional outbox provides durable retries.
- Email templates and provider delivery remain isolated.

### Disadvantages

- The provider is not selectable or budgeted yet.
- Real deliverability cannot be verified before credentials and domain setup.

### Integration requirements

- `EMAIL_FROM` and provider credentials in server environment variables.
- Bounded cron batch sending.
- Provider message ID, attempts, lease, and retry fields.
- Verification, reset, confirmation, cancellation, schedule-cancellation, and flagged-payment templates.

### Cost

Cost depends on provider volume and domain verification. MVP volume is modest, so a low-cost transactional provider is sufficient once selected.

---

## 9. File and image storage

### Recommended

**No file or image storage service for MVP.**

Use browser printing for the printable HTML ticket. PDF/QR generation is deferred under D-25. Passenger avatars and ticket uploads are not required.

### Why it fits

- No approved upload feature exists.
- It avoids object-storage IAM, lifecycle, malware, and CORS complexity.
- The ticket is rendered as HTML and printed from the browser.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| Cloudinary/S3-style storage | Only useful after a future file feature is approved |
| Database binary storage | Poor fit for large or unrelated file blobs |

### Cost

No separate file-storage infrastructure is required for MVP. This can remain a deferred decision until PDF/QR or document uploads are approved.

---

## 10. Validation and API documentation

### Recommended

**Zod for runtime validation; OpenAPI 3.1 generated from the same contract source.**

Validate every body, query, path parameter, sensitive route, and allowed sort/filter field.

### Why it fits

- Zod supports strict runtime schemas and TypeScript inference.
- Shared contracts keep frontend and backend fields synchronized.
- OpenAPI 3.1 provides machine-readable API documentation.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| Joi | Runtime validation only; weaker shared TypeScript/OpenAPI workflow |
| Express request decorators | Could increase coupling and framework-specific complexity |
| Swagger-only manual docs | Drifts from runtime validation |

### Integration requirements

- Generate both Zod and OpenAPI contracts from one source where tooling permits.
- Reject unknown fields on sensitive routes.
- Use field-path validation details.
- Keep `/api/v1/openapi.json` out of production or access-controlled if PII or implementation detail concern remains.

### Cost

No additional service cost. Contract tooling and CI validation add modest build time.

---

## 11. Testing

### Recommended

| Layer | Tool |
|---|---|
| Unit and contract | Vitest |
| API integration | Supertest |
| MongoDB replica-set integration | mongodb-memory-server replSet or Docker replSet |
| Browser E2E | Playwright |
| Accessibility | axe-core within Playwright |
| Load | k6 |
| HTTP payment sandbox | Manual/scheduled staging matrix |
| Security/dependency | npm audit, secret scanning, Dependabot-style checks |

### Why it fits

- Covers domain units, real MongoDB transactions, HTTP contracts, browser journeys, and concurrency.
- Vitest, Supertest, Playwright, and k6 remain lightweight and appropriate for one team.
- mongodb-memory-server replica set provides CI without a separate test cluster.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| Jest | Vitest is the lighter Vite/Vitest ecosystem fit for this monorepo |
| Cypress | Playwright is already in the roadmap and supports modern browser automation |
| No load tool | Unacceptable given the concurrent seat/pilot requirements |

### Integration requirements

- CI runs unit, integration, contract, and build checks on pull requests.
- Concurrency tests use a real replica set.
- Payment and credentialed provider tests run only in staging or scheduled jobs.
- Coverage gates follow the testing document.

---

## 12. Deployment and hosting

### Recommended

**One monorepo, two independently deployed Vercel projects:**

| Project | Runtime | Responsibility |
|---|---|---|
| `rtbs-web` | Next.js | Passenger/staff UI |
| `rtbs-api` | Express serverless function | REST API, webhooks, cron |

Use separate domains or origins and configure `WEB_ORIGIN` and `NEXT_PUBLIC_API_BASE_URL`.

### Supporting infrastructure

- MongoDB Atlas M10 staging baseline and production baseline, with replica set/PITR.
- Upstash Redis for distributed rate limiting.
- Vercel Cron for bounded outbox, expiry, reconciliation, and cancellation jobs.
- Sentry for API and web errors.
- SSLCOMMERZ sandbox and production accounts.
- Selected email provider account and verified sender domain.

### Why it fits

- Matches the user's separate deployment requirement.
- Keeps the backend modular but not distributed.
- Independent rollback and deployment of frontend and API.
- Serverless cost and operations remain appropriate for pilot traffic.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| Combined Next.js full-stack deployment | Does not meet the separate frontend/backend deployment requirement |
| Dedicated backend container/server | Higher cost and maintenance than serverless Express |
| Microservices | Not justified by current module, team, or scale |

### Cost

- Vercel: two project deployments and function usage.
- Atlas: M10 staging/production cost plus PITR/storage.
- Redis: low-volume REST counters.
- Email: based on provider and delivery volume.
- Sentry: start with a low-cost/team tier.

---

## 13. Monitoring and logging

### Recommended

- Pino structured JSON logs.
- Sentry for web and API exception capture.
- MongoDB Atlas metrics and slow-query monitoring.
- Vercel logs and function metrics.
- A `/health` endpoint with a MongoDB ping.

### Required signals

- HTTP latency and status.
- Booking created/succeeded/failed/conflict counts.
- Payment initiated/succeeded/failed/flagged counts.
- Hold expiry and seat allocation metrics.
- Email outbox sent/failed/retried.
- Cron batch duration, processed count, failed count, and lease state.
- MongoDB connection, primary failover, and transaction conflict metrics.

### Log restrictions

- Never log passwords, refresh/access tokens, raw IPN bodies, or card/wallet data.
- Redact or hash PII according to the Security document.
- Include `requestId` and route/status/latency, not full request bodies.

### Alternatives considered

| Alternative | Reason not selected |
|---|---|
| Datadog/New Relic as an MVP default | Additional cost and operational setup beyond current scale |
| Log-only/no error service | Insufficient for payment, IPN, and serverless failures |

---

## 14. Infrastructure dependencies

| Dependency | Environment variable or setup |
|---|---|
| MongoDB Atlas | `MONGODB_URI` |
| Better Auth | `BETTER_AUTH_SECRET` |
| Better Auth public auth origin | `BETTER_AUTH_URL` |
| Frontend origin | `WEB_ORIGIN` |
| API public origin | `NEXT_PUBLIC_API_BASE_URL` |
| SSLCOMMERZ | Store ID, store password, sandbox flag, IPN URL |
| Email | `EMAIL_API_KEY`, `EMAIL_FROM` after provider selection |
| Redis | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` |
| Cron | `CRON_SECRET` |
| Error monitoring | `SENTRY_DSN` |

All provider secrets remain server-side. Only public API origin values belong in `NEXT_PUBLIC_*`.

---

## 15. Technology trade-off summary

| Decision | Trade-off |
|---|---|
| JavaScript backend | Faster MVP implementation, but less compile-time protection than the selected TypeScript backend |
| Strict frontend TypeScript | Higher frontend quality, but frontend/backend contracts still require Zod/OpenAPI tooling |
| Native MongoDB driver | Precise transactions and updates, but no ORM-level convenience |
| MongoDB Atlas | Good document and transaction fit, but requires replica-set correctness and index discipline |
| Modular monolith | Low operational complexity, but module boundaries require code review |
| Separate Vercel projects | Independent deployment and rollback, but CORS/CSRF/deployment coordination are more complex |
| Better Auth lifecycle integration | Less custom security code, but collection/session semantics require explicit configuration and testing |
| Provider-neutral email adapter | Avoids premature provider choice, but provider integration and deliverability remain unresolved |
| Synchronous payment redirects | Simple UX, but only IPN/reconciliation can confirm a booking |

---

## 16. Unresolved decisions

The following need explicit approval before implementation:

1. Email provider and sender-domain provider.
2. Exact Node.js LTS, Next.js stable, React, Express, MongoDB, and driver patch baselines.
3. Zod 3 vs. Zod 4 and the OpenAPI contract-generation approach.
4. Better Auth access/session mode and exact staff 8-hour absolute-expiry mapping.
5. Route draft/published lifecycle and coach mutation guard.
6. Payment initiated-record ordering and session reuse behavior.
7. Final flagged-payment resolution fields.
8. Cron batch sizes and target function duration.
9. Redis/fail-open versus fail-closed behavior for non-auth reads.

No package installation or application implementation should begin until these decisions and this stack recommendation are approved.
