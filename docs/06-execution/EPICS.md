# RTBS Epics

## E1 - Foundation and delivery platform

**Priority:** Must  
**Objective:** Reproducible local, CI, preview, staging, and production foundations.  
**Stories:** US-001, US-002, US-003  
**Dependencies:** Approved language/tool versions, Atlas, Vercel, secret/provider setup.  
**Exit:** Transactions and deployments work; CI and health checks are established.

## E2 - Identity and access

**Priority:** Must  
**Objective:** Secure passenger/staff identity, sessions, password lifecycle, and RBAC.  
**Stories:** US-004-US-009  
**Dependencies:** E1; pinned Better Auth.  
**Exit:** Verify/login/reset/RBAC and lockout flows pass integration tests.

## E3 - Catalog, routes, schedules, and inventory

**Priority:** Must  
**Objective:** Manage the operator catalog and create schedule-specific seat inventory.  
**Stories:** US-010-US-015  
**Dependencies:** E1, E2; ownership policy.  
**Exit:** Valid catalog and schedules generate exact seats, and schedule cancellation releases work safely.

## E4 - Search and seat availability

**Priority:** Must  
**Objective:** Provide segment-aware discovery and an advisory seat map.  
**Stories:** US-016-US-018  
**Dependencies:** E3.  
**Exit:** Search/seat map return server-derived availability and meet performance targets.

## E5 - Booking holds and PNR

**Priority:** Must  
**Objective:** Atomically hold 1-4 seats and issue PNRs with concurrency protection.  
**Stories:** US-019-US-023  
**Dependencies:** E2, E3, E4.  
**Exit:** Concurrency, idempotency, expiry, and booking access invariants pass.

## E6 - Payment and reconciliation

**Priority:** Must  
**Objective:** Initiate SSLCOMMERZ checkout and confirm only validated successful payments.  
**Stories:** US-024-US-028  
**Dependencies:** E5; provider credentials.  
**Exit:** Sandbox and reconciliation scenarios confirm, reject, or flag correctly.

## E7 - Cancellation, notifications, and staff operations

**Priority:** Must  
**Objective:** Complete cancellation, email, PNR lookup, and staff administration flows.  
**Stories:** US-029-US-034  
**Dependencies:** E5/E6/E2.  
**Exit:** No-refund cancellation, schedule fan-out, auditable staff views, and outbox processing work.

## E8 - Reporting, hardening, compliance, and release

**Priority:** Must  
**Objective:** Reports, security, quality gates, operations, and release readiness.  
**Stories:** US-035-US-039  
**Dependencies:** All prior epics.  
**Exit:** MVP gate is met and unresolved launch dependencies are closed.
