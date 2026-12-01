# RTBS Traceability Matrix

This matrix links approved requirements to epics, stories, use cases, acceptance criteria, tests, and implementation artifacts.

## Requirement coverage

| Requirement/decision | Epic | Stories | Use cases | Acceptance | Existing test reference |
|---|---|---|---|---|---|
| FR-AUTH-01 | E2 | US-004, US-005 | UC-01 | US-004/US-005 | EC-01-07 |
| FR-AUTH-02/03/04/05 | E2 | US-006-US-009 | UC-02 | US-006-US-009 | EC-08-18 |
| FR-CAT-01/02/03/04/05/06 | E3 | US-010-US-015 | UC-03-UC-05 | US-010-US-015 | EC-19-43 |
| FR-SEARCH-01/02 | E4 | US-016-US-018 | UC-06/UC-07 | US-016-US-018 | EC-44-58 |
| FR-BOOK-01/02/03/04/05/06/07/08 | E5 | US-019-US-023 | UC-07/UC-08/UC-12 | US-019-US-023 | EC-59-84; CT-01-10 |
| FR-PAY-01/02/03/04/05/06/07 | E6 | US-024-US-028 | UC-09/UC-10/UC-13 | US-024-US-028 | PT-01-14 |
| FR-CANCEL-01/02/03/04/05 | E7 | US-029-US-030 | UC-11/UC-12 | US-029/US-030 | EC cancellation cases |
| FR-ADMIN-01/02/03 | E7/E8 | US-023, US-033-US-036 | UC-12/UC-13 | US-023, US-033-US-036 | ET-09-13 |
| FR-NOTIF-01/02 | E7 | US-032 | UC-10/UC-11/UC-13 | US-032 | Email outbox tests |
| NFR-PERF-01 | E4/E8 | US-016, US-038 | UC-06/UC-13 | US-016/US-038 | Search/load tests |
| NFR-DATA-01/02 | E5/E6/E8 | US-019-US-028, US-037-US-038 | UC-08-UC-10/UC-13 | US-019-US-028, US-037-US-038 | Concurrency/payment suites |
| NFR-SEC-01/02 | E2/E6/E8 | US-004-US-009, US-024-US-028, US-038 | UC-01/UC-02/UC-09/UC-10 | US-004-US-009, US-024-US-028, US-038 | Auth/payment/security suites |
| NFR-PRIV-01 | E8 | US-037 | UC-13 | US-037 | Retention/redaction tests |
| NFR-OBS-01 | E1/E8 | US-003, US-039 | UC-13 | US-003, US-039 | Observability/runbook tests |
| NFR-A11Y-01 | E8 | US-038 | UC-06-UC-12 | US-038 | WCAG/Playwright accessibility |
| NFR-MAINT-01 | E1/E8 | US-001, US-038 | UC-13 | US-001, US-038 | CI and contract tests |

## Business-rule coverage

| Rule area | Epic/stories | Use cases | Acceptance |
|---|---|---|---|
| Segment/seat overlap (BR-SEG-01/BR-SEAT-01/INV-01) | E4/E5: US-018-US-021 | UC-07/UC-08 | US-018-US-021 |
| Time/cutoff/grace (BR-TIME, BR-HOLD) | E4/E5/E7: US-017, US-019-US-021, US-031 | UC-06/UC-08/UC-13 | US-017, US-019-US-021, US-031 |
| Fare/server amount (BR-FARE, INV-06) | E4/E5/E6: US-017, US-019, US-024-US-025 | UC-06/UC-08/UC-09/UC-10 | US-017, US-019, US-024-US-025 |
| Booking lifecycle (BR-BOOK) | E5/E7: US-019-US-023, US-029-US-031 | UC-08/UC-11/UC-12/UC-13 | US-019-US-023, US-029-US-031 |
| Payment lifecycle (BR-PAY) | E6: US-024-US-028 | UC-09/UC-10/UC-13 | US-024-US-028 |
| Cancellation/no-refund (BR-CANCEL) | E7: US-029-US-032 | UC-11/UC-13 | US-029-US-032 |
| Schedule cancellation (BR-SCHED) | E3/E7: US-015, US-030 | UC-05/UC-11 | US-015, US-030 |
| Roles/ownership (BR-ROLE) | E2/E3/E7: US-009-US-015, US-033-US-034 | UC-02-UC-05/UC-12 | US-009-US-015, US-033-US-034 |
| Reporting (BR-REP) | E8: US-035-US-036 | UC-13 | US-035-US-036 |
| Retention/privacy (BR-DATA) | E1/E8: US-003, US-037-US-039 | UC-13 | US-003, US-037-US-039 |

## Use-case coverage

| Use case | Story links | Acceptance | Testing |
|---|---|---|---|
| UC-01 | US-004, US-005 | AC-US-004/005 | EC-01-07 |
| UC-02 | US-006-US-009 | AC-US-006-009 | EC-08-18 |
| UC-03 | US-010, US-011 | AC-US-010/011 | EC-19-43 |
| UC-04 | US-012-US-014 | AC-US-012-014 | EC-21-43 |
| UC-05 | US-015, US-030 | AC-US-015/030 | EC-33-35 |
| UC-06 | US-016, US-017 | AC-US-016/017 | EC-44-58 |
| UC-07 | US-018 | AC-US-018 | EC-51-58 |
| UC-08 | US-019-US-022 | AC-US-019-022 | EC-59-84, CT-01-10 |
| UC-09 | US-024-US-026 | AC-US-024-026 | PT-01/11/14 |
| UC-10 | US-025-US-028 | AC-US-025-028 | PT-02-10/12/13 |
| UC-11 | US-029-US-032 | AC-US-029-032 | Cancellation/notification tests |
| UC-12 | US-023, US-033-US-034 | AC-US-023/033/034 | Staff PNR/auth tests |
| UC-13 | US-031, US-035-US-039 | AC-US-031/035-039 | Cron/report/audit/load tests |

## MoSCoW and MVP exclusions

| Category | Items |
|---|---|
| Must | E1-E8 and US-001-US-039 |
| Should | No approved Should scope remains; candidates require change control |
| Could | No approved Could scope for locked MVP |
| Won't (MVP) | Refund engine, VAT/tax, fare classes, service fees, promotions, waitlist/RAC/quotas, partial/multi-leg/round-trip, SMS/WhatsApp, PDF/QR, CSV, MFA |

## Coverage check

- Passenger use cases: UC-01, UC-02, UC-06-UC-11.
- Admin use cases: UC-02-UC-05, UC-10-UC-13.
- Staff/Operator use cases: UC-02-UC-05, UC-11-UC-13.
- Security, concurrency, payment, recovery: covered across US-020, US-021, US-025-US-028, US-031, US-038.
- Deferred decisions: explicitly excluded until change approval; D-30 is launch-blocking compliance review.
