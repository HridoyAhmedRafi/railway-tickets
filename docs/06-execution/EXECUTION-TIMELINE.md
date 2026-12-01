# RTBS Execution Timeline

## Timeline assumptions

- Work starts only after implementation approval.
- Sprint dates, durations, story-point estimates, and team availability are TBD.
- The timeline is dependency-driven. A milestone cannot be marked complete solely because calendar time elapsed.
- The existing Roadmap proposes ~9.5 engineering weeks plus buffer; this timeline does not adopt that figure as a commitment.

## Mermaid timeline

```mermaid
gantt
    title RTBS MVP configurable execution timeline
    dateFormat  YYYY-MM-DD
    axisFormat  Sprint

    section Gate
    Approval and dependency closure :milestone, m0a, 2026-01-01, 1d

    section Foundation
    Sprint 1 - Foundation :s1, after m0a, 1s
    M0 Foundation ready :milestone, m0, after s1, 1d

    section Identity
    Sprint 2 - Identity :s2, after s1, 1s
    M1 Identity ready :milestone, m1, after s2, 1d

    section Catalog
    Sprint 3 - Catalog :s3, after s2, 1s
    M2 Catalog ready :milestone, m2, after s3, 1d

    section Discovery
    Sprint 4 - Search :s4, after s3, 1s
    M3 Discovery ready :milestone, m3, after s4, 1d

    section Booking
    Sprint 5 - Booking :s5, after s4, 1s
    M4 Booking core ready :milestone, m4, after s5, 1d

    section Payments and operations
    Sprint 6 - Payment and operations :s6, after s5, 1s
    M5 Payments ready :milestone, m5, after s6, 1d

    section Release
    Sprint 7 - Hardening and UAT :s7, after s6, 1s
    M6 Operations ready :milestone, m6, after s7, 1d
    M7 MVP release gate :milestone, m7, after s7, 1d
```

The Mermaid dates use placeholders and should be replaced after the project start date and sprint lengths are agreed.

## Dependency-aware sequence

| Phase | Predecessors | Entry criteria | Exit evidence |
|---|---|---|---|
| Approval closure | None | Scope/roles/contracts approved | Written go/no-go |
| Sprint 1 | Approval closure | Language/tool/access decisions | M0 |
| Sprint 2 | M0 | Better Auth pin/email setup | M1 |
| Sprint 3 | M1 | Catalog ownership and route rules | M2 |
| Sprint 4 | M2 | Schedule/seat queries | M3 |
| Sprint 5 | M3 | Replica-set and transaction environment | M4 |
| Sprint 6 | M4 | Sandbox credentials/IPN validation | M5; cancellation/operations evidence |
| Sprint 7 | M5-M6 | Full feature slices and test environment | M7 |

## Critical dependencies

- Better Auth exact adapter/session behavior blocks Sprint 2 and booking ownership.
- MongoDB replica-set transactions block Sprint 5.
- SSLCOMMERZ credentials/callback behavior block Sprint 6.
- Email provider/domain blocks verification and notification acceptance.
- Legal no-refund/retention review blocks production.
- Formal OpenAPI validation blocks runtime contract closure.

## Configurable dates

Replace all TBD fields below after availability is known:

| Item | Start | Finish | Duration | Estimate |
|---|---|---|---|---|
| Approval | TBD | TBD | TBD | TBD |
| Sprints 1-7 | TBD | TBD | TBD | TBD |
| M0-M7 | TBD | TBD | TBD | TBD |
| Staging UAT | TBD | TBD | TBD | TBD |
| Production release | TBD | TBD | TBD | TBD |
