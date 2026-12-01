# AGENTS.md — RTBS

Railway Ticket Booking System (RTBS): a Bangladesh single-operator railway ticketing MVP. This repository is currently **documentation-only**; no application code exists.

## 1. Project Integrity

- The approved docs are the source of truth. Implement what `docs/00-governance/PRD.md`, `docs/00-governance/BUSINESS-RULES.md`, `docs/02-architecture/`, `docs/03-database/`, and `docs/04-api/` specify.
- Never silently change scope, locked decisions `D-01…D-18`, status values, the money model, or API/database contracts. Deferred `D-19…D-30` remain out of scope.
- Keep frontend, backend, database, and API consistent. A contract change updates every affected layer and its documentation in the same change.
- Never invent requirements. If docs conflict or a requirement is ambiguous, stop and ask; do not guess.

## 2. Documentation

Read first:

1. `docs/00-governance/PROJECT_REFERENCE.md` — canonical terms, values, `D-01…D-30`, invariants.
2. `docs/00-governance/PRD.md` and `docs/00-governance/BUSINESS-RULES.md` — scope and behaviour.
3. `docs/02-architecture/ARCHITECTURE-REVIEW.md` — findings `F-01…F-10` and unresolved decisions.

Canonical locations:

- Product and behaviour: `docs/00-governance/`, `docs/01-product/`
- Architecture and stack: `docs/02-architecture/`
- Database, indexes, data flows: `docs/03-database/`
- REST contract, errors, OpenAPI: `docs/04-api/`
- Security and testing: `docs/05-quality/`
- Detailed stories, tasks, acceptance, traceability: `docs/06-execution/`
- Current execution board and progress: `docs/project-planning/MASTER-TASK-BOARD.md`, `docs/project-planning/EXECUTION-TRACKER.md`

Rules:

- Update the relevant docs in the same change as an approved implementation change.
- Preserve stable IDs (`D-*`, `BR-*`, `FR-*`, `NFR-*`, `INV-*`, `EC-*`, `US-*`, `T-*`, `ST-*`); add rather than renumber.
- `ST-###` is overloaded: subtasks in `docs/project-planning/`, security tests `ST-01…22` in `docs/05-quality/TESTING.md`. Name the document when referencing one.
- `docs/project-planning/` is newer for sequencing and status; `docs/06-execution/` holds the detailed story/task set. If they disagree, raise the conflict instead of silently choosing.
- Do not copy the full docs set into this file; reference the paths above.

## 3. Development Standards

- **No code yet.** There is no root `package.json`, lockfile, source tree, or CI. Do not scaffold, install dependencies, or invent build/test/lint commands until the user approves implementation and task `T-001`.
- Approved structure: npm-workspaces monorepo with `apps/web` (Next.js App Router), `apps/api` (Express exported as a Vercel function), and `packages/shared` (Zod contracts and error codes). Two independently deployed Vercel projects.
- Approved stack: Next.js/React + strict TypeScript frontend; Express API; native MongoDB driver; Zod; Better Auth; SSLCOMMERZ; Upstash Redis for rate limits; Vercel Cron; Sentry. **Backend JavaScript vs TypeScript is unresolved** — ask before choosing.
- `apps/web` must not read MongoDB, compute authoritative fares, enforce roles, or decide seat availability. `apps/api` owns business logic and database access.
- Write modular, type-safe code at contract boundaries. Avoid unnecessary dependencies, duplicated logic, and overengineering; no microservices, dedicated worker, message broker, or ODM.
- Use the native MongoDB driver. Transactions require a replica set; tests use `mongodb-memory-server` replSet or Docker `--replSet`, never a standalone MongoDB.

## 4. Security

- Enforce authentication, authorization, ownership checks, and Zod input validation at the API boundary. Never trust client-supplied amounts, roles, IDs, or availability.
- Use Better Auth under `/api/v1/auth`; passenger sessions last up to 30 days, staff sessions have an 8-hour absolute limit. Keep secrets in the API project and out of `NEXT_PUBLIC_*`.
- Staff are password-only in the MVP (no MFA; `D-19` deferred). Use 12+ character staff passwords; promoting a passenger to staff forces a reset, revokes sessions, and blocks login until the new password is set.
- Never store card/wallet credentials. SSLCOMMERZ hosted checkout only; validate IPN and amount server-side; redirect URLs never change booking state.
- Rate-limit with Upstash; auth/payment endpoints fail closed, search may fail open. Redact PII in logs and Sentry. Staff PII/booking views require `X-Audit-Reason`.
- Follow `docs/05-quality/SECURITY.md` and the security rules in `docs/00-governance/BUSINESS-RULES.md`.

## 5. Execution Workflow

- Follow `docs/project-planning/PROJECT-ROADMAP.md`, `docs/project-planning/MASTER-TASK-BOARD.md`, and `docs/project-planning/EXECUTION-TRACKER.md`.
- Work on **one approved task at a time** (`T-###`). Check its dependencies and start conditions before implementing.
- **Do not automatically start the next task.** Finish and verify the current one, then wait for direction.
- The planning package is still *“Proposed; awaiting owner approval.”* Do not implement until the approval checklist in `docs/00-governance/PROJECT_REFERENCE.md` is satisfied.
- Ask for clarification when requirements are ambiguous or a task conflicts with the docs.

## 6. Quality Assurance

- When code exists, run the relevant tests, type checks, and builds before reporting completion. Approved tools: Vitest, Supertest, `mongodb-memory-server` replSet, Playwright/axe-core, k6.
- Verify the task's acceptance criteria and evidence requirements; update `docs/project-planning/EXECUTION-TRACKER.md` only with real evidence.
- Never claim unverified or partial work is complete. State what was run and what was not.
- No commands exist yet; do not fabricate results.

## 7. Change Control

- Before changing an existing decision, identify conflicts, risks, and architectural/database/API impact.
- Request approval for significant changes: scope, `D-01…D-18`, contracts, schemas, security posture, or deployment model. For locked decisions, write an impact proposal and update every affected doc.
- Never overwrite or delete important files without authorization. Inspect existing work before replacing it.
- Keep `docs/00-governance/PROJECT_REFERENCE.md` and the documents in its consistency section aligned in the same change.

## Known unresolved decisions

Do not resolve these silently; confirm with the user:

- Backend language: JavaScript (`docs/02-architecture/SYSTEM-ARCHITECTURE.md`) vs TypeScript (`docs/02-architecture/TECH-STACK.md`, `docs/03-database/DATABASE.md`); `docs/04-api/API.md` leaves it open.
- Better Auth version, MongoDB adapter/session schema, session-vs-JWT mode, and staff 8-hour absolute mapping.
- Payment idempotency boundary, initiated-record ordering, and payment-session reuse.
- Route draft/published lifecycle and coach-template mutation guard.
- Flagged-payment resolution fields and resolved-state semantics.
- Cron batch/duration targets and IP truncation vs hashing.
- Email provider is neutral (`D-28`); **Resend is not approved**.

## Non-negotiable product rules

- Bangladesh, BDT integer poisha; no VAT, fare classes, or service fees. `totalMinor = farePerPassengerMinor × passengerCount`.
- **No refunds**: cancellation releases seats only; no refund endpoint, job, status, or collection. Late/duplicate/mismatched payments are `flagged`, resolved offline.
- Cancellation is allowed only before boarding-station departure; at or after departure return `409 BOOKING_NOT_CANCELLABLE`.
- SSLCOMMERZ only; IPN/validation is authoritative.
- 1–4 passengers; each pays and occupies a seat; ages 1–120.
- 10-minute hold + 2-minute grace (capped at boarding-station departure); one active hold per user; expiry is lazy.
- Booking closes 5 minutes before boarding-station departure.
- Segment allocation is `[fromSeq, toSeq)`; conflict predicate is `a.fromSeq < b.toSeq && b.fromSeq < a.toSeq`.
- PNR is 10 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, crypto-random, and unique forever.
- Roles `passenger`, `train_operator`, `admin`; one railway operator; Train Operators are scoped to their own trains.
- Retention is 1 year, then anonymise; notifications are email-only.
