# RTBS User Stories

Estimates and sprint assignments are TBD. MoSCoW priority is **Must** unless noted. Story acceptance is in [ACCEPTANCE-CRITERIA.md](ACCEPTANCE-CRITERIA.md); use-case links are in [TRACEABILITY-MATRIX.md](TRACEABILITY-MATRIX.md).

| ID | Epic | Story | Priority | Use case | Requirements |
|---|---|---|---|---|---|
| US-001 | E1 | As a developer, I want reproducible environments and CI, so that work can be verified consistently. | Must | UC-13 | NFR-MAINT-01, Roadmap 0 |
| US-002 | E1 | As a developer, I want preview/staging deployments and health checks, so that database and service readiness is observable. | Must | UC-13 | NFR-AVAIL-01, NFR-OBS-01 |
| US-003 | E1 | As an operator, I want structured redacted logs and request IDs, so that failures can be investigated safely. | Must | UC-13 | NFR-OBS-01, BR-DATA-07 |
| US-004 | E2 | As a passenger, I want to register and verify email, so that I can safely use booking features. | Must | UC-01 | FR-AUTH-01 |
| US-005 | E2 | As a passenger, I want verification and resend behavior, so that expired links can be recovered. | Must | UC-01 | FR-AUTH-01, BR-DATA-03 |
| US-006 | E2 | As a user, I want secure login and lockout, so that protected features are unavailable to unauthorized users. | Must | UC-02 | FR-AUTH-02, BR-ROLE-04 |
| US-007 | E2 | As a user, I want rotating sessions, so that refresh credentials remain protected. | Must | UC-02 | FR-AUTH-02 |
| US-008 | E2 | As a user, I want password reset/change, so that I can recover or rotate credentials. | Must | UC-02 | FR-AUTH-03 |
| US-009 | E2 | As an Admin, I want profile/user role/status management, so that access is controlled and audited. | Must | UC-02 | FR-AUTH-04/05, FR-ADMIN-01, BR-ROLE-05/11 |
| US-010 | E3 | As an Admin or Operator, I want to manage stations and trains, so that catalog data is current and owned. | Must | UC-03 | FR-CAT-01/02/06 |
| US-011 | E3 | As an Operator/Admin, I want coach templates, so that physical seats can be generated. | Must | UC-03 | FR-CAT-02, BR-SEAT-10 |
| US-012 | E3 | As an Operator/Admin, I want immutable published routes, so that journeys and fares are consistent. | Must | UC-04 | FR-CAT-03, BR-FARE-05/06 |
| US-013 | E3 | As an Operator/Admin, I want to create schedules, so that a train runs on a service date. | Must | UC-04 | FR-CAT-04 |
| US-014 | E3 | As an Operator/Admin, I want exact seat generation, so that inventory exists for every schedule. | Must | UC-04 | FR-CAT-04, I-08/I-09 |
| US-015 | E3 | As an Operator/Admin, I want to cancel schedules, so that affected journeys and bookings stop safely. | Must | UC-05 | FR-CAT-05, BR-SCHED-01/10 |
| US-016 | E4 | As a passenger, I want segment-aware trip search, so that I find available journeys for my route/date. | Must | UC-06 | FR-SEARCH-01/02 |
| US-017 | E4 | As a passenger, I want trip details and server-derived fare, so that I understand the journey and price. | Must | UC-06 | FR-SEARCH-01, BR-FARE-07/08 |
| US-018 | E4 | As a passenger, I want a seat map, so that I can optionally choose seats. | Must | UC-07 | FR-BOOK-02, BR-SEAT-09/12 |
| US-019 | E5 | As a verified passenger, I want to create a 1-4 passenger hold, so that seats are reserved for payment. | Must | UC-08 | FR-BOOK-01/03/04/05 |
| US-020 | E5 | As a passenger, I want automatic/all-or-nothing seat allocation, so that no partial or overlapping booking occurs. | Must | UC-08 | FR-BOOK-04, INV-01/04 |
| US-021 | E5 | As a passenger, I want one hold and safe expiry, so that old holds do not block inventory. | Must | UC-08 | FR-BOOK-03/07/08, INV-05/11 |
| US-022 | E5 | As a passenger, I want idempotent booking replay, so that retries do not create duplicate holds. | Must | UC-08 | FR-BOOK-06 |
| US-023 | E5 | As an authorized user/staff member, I want to view a booking, so that I can inspect journey and PNR details. | Must | UC-12 | FR-ADMIN-02, BR-BOOK-09 |
| US-024 | E6 | As a passenger, I want a server-priced checkout session, so that the hosted provider receives the exact total. | Must | UC-09 | FR-PAY-01/02 |
| US-025 | E6 | As the system, I want valid SSLCOMMERZ IPN validation, so that only authoritative success confirms a booking. | Must | UC-10 | FR-PAY-03/05 |
| US-026 | E6 | As a passenger, I want browser redirects to remain informational, so that redirects cannot falsely confirm payment. | Must | UC-09/UC-10 | BR-PAY-07 |
| US-027 | E6 | As an Admin, I want duplicate/late/mismatch payments flagged, so that money and booking inconsistencies receive offline review. | Must | UC-10 | FR-PAY-07, BR-PAY-09/10/11 |
| US-028 | E6 | As an operator, I want payment reconciliation, so that missed IPNs can converge safely. | Must | UC-13 | FR-PAY-03, FR-PAY-04 |
| US-029 | E7 | As a passenger, I want to cancel my booking before departure, so that my seats are released with clear no-refund terms. | Must | UC-11 | FR-CANCEL-01/02/03/04 |
| US-030 | E7 | As staff, I want audited booking/schedule cancellation, so that operator-owned cancellations are controlled. | Must | UC-11/UC-12 | FR-CANCEL-05, BR-CANCEL-08/09 |
| US-031 | E7 | As the system, I want lazy and cron hold expiry, so that expired holds stop blocking inventory safely. | Must | UC-13 | FR-BOOK-07, BR-HOLD-12 |
| US-032 | E7 | As a passenger, I want durable confirmation/cancellation emails, so that PNR and cancellation details reach me. | Must | UC-09/UC-11 | FR-NOTIF-01/02 |
| US-033 | E7 | As staff, I want authorized PNR and booking lookup, so that I can verify and assist customers. | Must | UC-12 | FR-ADMIN-02, BR-ROLE-07/10 |
| US-034 | E7 | As an Admin, I want user role/status management, so that platform access is controlled. | Must | UC-02/UC-12 | FR-ADMIN-01, BR-ROLE-05/11 |
| US-035 | E8 | As an Admin/Operator, I want sales reports, so that I can reconcile succeeded payments. | Must | UC-13 | FR-ADMIN-03, BR-REP-01/02/03 |
| US-036 | E8 | As an Admin/Operator, I want occupancy reports, so that inventory utilization is measurable. | Must | UC-13 | FR-ADMIN-03, BR-REP-04/08 |
| US-037 | E8 | As an Admin, I want audit logs and PII controls, so that sensitive actions are traceable and private. | Must | UC-13 | FR-ADMIN-01/02, BR-DATA-01/06/07/08 |
| US-038 | E8 | As an operator, I want performance/security controls, so that the pilot can operate safely. | Must | UC-13 | NFR-PERF-01, NFR-SEC-01, NFR-A11Y-01 |
| US-039 | E8 | As a release owner, I want a complete launch gate, so that UAT and production readiness are verifiable. | Must | UC-13 | ROADMAP MVP gate, D-30 |
