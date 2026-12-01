# RTBS Sprint Plan

Dates and estimates are TBD until the team confirms capacity. Sprint goals follow dependencies, not calendar estimates.

## Sprint 1 - Foundation

- **Goal:** Reproducible development, CI, replica-set transactions, preview deployments, and observability.
- **Stories:** US-001, US-002, US-003
- **Dependencies:** Approved backend language; Atlas/Vercel access.
- **Expected outcome:** A deployable skeleton with a passing transaction and health test.
- **Potential blocker:** D-28 email provider, Better Auth version, and backend-language decision may slow account setup.
- **Exit:** M0 evidence complete.

## Sprint 2 - Identity

- **Goal:** Verified passenger/staff account lifecycle and RBAC.
- **Stories:** US-004-US-009
- **Dependencies:** Sprint 1; Better Auth pin; email adapter/domain.
- **Expected outcome:** Registration, login, reset, profile, role/status, lockout, and session controls work.
- **Potential blocker:** Better Auth exact MongoDB schema and staff session settings.
- **Exit:** M1 evidence complete.

## Sprint 3 - Catalog and inventory

- **Goal:** Stations, trains, routes, schedules, and schedule-specific seats.
- **Stories:** US-010-US-015
- **Dependencies:** Sprint 1-2; route snapshot conventions.
- **Expected outcome:** Valid catalog can create immutable routes and exact seat inventories.
- **Potential blocker:** Route draft/published lifecycle or ownership reassignment ambiguity.
- **Exit:** M2 evidence complete.

## Sprint 4 - Search and selection

- **Goal:** Segment-aware discovery and accessible seat selection.
- **Stories:** US-016-US-018
- **Dependencies:** Sprint 3.
- **Expected outcome:** Search, trip detail, and seat map read server-derived availability.
- **Potential blocker:** Availability query performance and Vercel serverless limits.
- **Exit:** M3 evidence complete.

## Sprint 5 - Booking and holds

- **Goal:** Atomic idempotent booking, PNR, holds, expiry, and concurrency safety.
- **Stories:** US-019-US-023
- **Dependencies:** Sprints 2-4.
- **Expected outcome:** No double/partial/overlapping allocations and one active hold per user.
- **Potential blocker:** MongoDB transaction conflicts or incorrect overlap/expiry implementation.
- **Exit:** M4 evidence complete.

## Sprint 6 - Payment, cancellation, and operations

- **Goal:** Verified SSLCOMMERZ flow, reconciliation, cancellation, email, staff lookup, and user actions.
- **Stories:** US-024-US-034
- **Dependencies:** Sprint 5; sandbox credentials/IPN URL; email provider.
- **Expected outcome:** Payment confirms only after validation; cancellation/no-refund and staff flows are safe.
- **Potential blocker:** SSLCOMMERZ sandbox callback fields, reconciliation semantics, email deliverability.
- **Exit:** M5 and major M6 evidence complete.

## Sprint 7 - Reports, hardening, UAT, and release

- **Goal:** Reporting, audit/retention, security, accessibility, load, UAT, and launch controls.
- **Stories:** US-035-US-039
- **Dependencies:** Sprints 1-6; legal and operational approvals.
- **Expected outcome:** MVP gate met and release package approved.
- **Potential blocker:** Legal review, formal OpenAPI validation, load environment, or unresolved flagged-payment runbook.
- **Exit:** M6/M7 evidence complete.
