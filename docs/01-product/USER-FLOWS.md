# User Flows

> **Project:** Railway Ticket Booking System (RTBS) — Bangladesh MVP
> **Status:** Revision 2 — decisions locked 2026-11-29
> **Related:** [PRD](../00-governance/PRD.md) · [Architecture](../02-architecture/ARCHITECTURE.md) · [Database](../03-database/DATABASE.md) · [API](../04-api/API.md) · [Business Rules](../00-governance/BUSINESS-RULES.md) · [Security](../05-quality/SECURITY.md) · [Edge Cases](EDGE-CASES.md) · [Roadmap](../06-execution/ROADMAP.md) · [Testing](../05-quality/TESTING.md) · [Project Reference](../00-governance/PROJECT_REFERENCE.md)

---

## 1. Personas

| Persona | Goal | Context |
|---|---|---|
| **Passenger** | Book a seat on a specific train/date with minimal friction | Mobile browser, intermittent connectivity, bKash/card |
| **Train Operator** | Keep schedules, coaches, and fares correct for assigned trains | Desktop, office hours |
| **Admin** | Oversee users, catalog, bookings, payments, and reports | Desktop, full access |

---

## 2. Flow index

| ID | Flow | Primary actor |
|---|---|---|
| UF-01 | Register and verify email | Passenger |
| UF-02 | Log in / reset password | Passenger, staff |
| UF-03 | Search trips | Passenger |
| UF-04 | Choose seats | Passenger |
| UF-05 | Create booking and hold | Passenger |
| UF-06 | Pay with SSLCOMMERZ | Passenger |
| UF-07 | View booking and ticket | Passenger |
| UF-08 | Cancel booking (no refund) | Passenger |
| UF-09 | Create train, route, and schedule | Admin, Operator |
| UF-10 | Cancel a schedule | Admin, Operator |
| UF-11 | Resolve a flagged payment | Admin |
| UF-12 | View sales and occupancy | Admin, Operator |
| UF-13 | Look up a booking by PNR | Staff |

---

## 2A. Role entry points and authentication

| Role | Entry point | Authentication | Session | Primary post-login destination |
|---|---|---|---|---|
| Passenger | `/register`, `/login`, public search | Better Auth email/password; secure session plus any approved short-lived access credential | Passenger session valid for up to 30 days | Search or the page requested before login |
| Train Operator | Staff login route | Email/password; staff password requirements | 8-hour absolute staff session target | Operator schedule/dashboard view |
| Admin | Staff login route | Email/password; staff password requirements | 8-hour absolute staff session target | Admin dashboard |

All protected UI routes verify the access token. Sensitive staff actions re-read role and ownership from the database. Staff PII and payment views require an audit reason. Suspended users and users with a pending staff password reset are not allowed to continue protected workflows.

“Staff” refers to the two approved internal roles: **Train Operator** and **Admin**. Their shared authentication and audit controls apply; role-specific ownership and capabilities are documented below.

---

## 2B. Passenger journey — Search to ticket

```mermaid
flowchart TD
    A[Visit public site] --> B{Authenticated?}
    B -- No --> C[Register or login]
    C --> D{Email verified?}
    D -- No --> E[Verify email or resend link] --> D
    D -- Yes --> F[Search]
    B -- Yes --> F
    F --> G[Enter origin, destination, date, passenger count]
    G --> H[GET /trips/search]
    H --> I{Trip available?}
    I -- No --> J[No-trip or sold-out result]
    J --> K[Change date or passenger count] --> G
    I -- Yes --> L[Select train]
    L --> M[GET trip detail]
    M --> N{Seat choice}
    N -- Auto assign --> O[Continue]
    N -- Select seats --> P[GET seat map]
    P --> Q[Select exactly passenger-count seats]
    Q --> R{Selection valid?}
    R -- No --> Q
    R -- Yes --> O
    O --> S[Enter passenger details]
    S --> T[Review fare, journey, seats, and no-refund notice]
    T --> U{Confirmed?}
    U -- No --> S
    U -- Yes --> V[POST /bookings with idempotency key]
    V --> W{Booking result}
    W -- Seat unavailable --> X[Refresh availability] --> N
    W -- Active hold exists --> Y[Resume or cancel existing hold]
    W -- Booking closed --> Z[Choose another trip]
    W -- 201 --> AA[pending_payment hold]
    AA --> AB[Pay now]
    AB --> AC[POST payment-session]
    AC --> AD[Redirect to SSLCOMMERZ hosted checkout]
    AD --> AE{Checkout outcome}
    AE -- Cancel/fail --> AF[Retry within grace or wait for expiry]
    AF --> AA
    AE -- Pay --> AG[Return redirect]
    AG --> AH[Poll booking status]
    AH --> AI{Authoritative result}
    AI -- Confirmed --> AJ[Show PNR and ticket]
    AI -- Pending --> AK[Continue confirming / close and wait for email]
    AI -- Flagged --> AL[Payment unresolved; contact support/admin review]
    AI -- Expired --> AM[Release seats; return to search]
    AJ --> AN{User action}
    AN -- View later --> AO[My bookings]
    AN -- Print --> AP[Printable HTML ticket]
    AN -- Cancel --> AQ[No-refund warning and confirmation] --> AR[Cancelled, seats released]
```

### Passenger decision and failure matrix

| Stage | Success | Failure or alternative |
|---|---|---|
| Authentication | Verified user proceeds to search or intended route | Unverified account is blocked from booking; suspended/reset-required staff-style accounts cannot continue |
| Search | Segment-aware trips with available seats are displayed | Invalid pair, no trips, API failure, or sold-out state |
| Seat map | Exactly the required number of available seats are selected | Seat conflict refreshes availability; map failure falls back to auto-assign |
| Passenger details | Valid 1-4 passenger records are ready for review | Validation errors remain inline; no partial booking |
| Booking review | No-refund notice is acknowledged and hold is created | Active hold, seat conflict, cutoff, or network timeout |
| Payment | Verified IPN/reconciliation confirms within grace | Fail/cancel remains pending; late, duplicate, mismatched, or cancelled-booking payments are flagged |
| Ticket | PNR and journey details are available | Pending is polled; redirects alone never confirm |
| Cancellation | Seats are released and no refund is created | Already cancelled is idempotent; departure cutoff rejects cancellation |

The hold countdown represents `paymentGraceUntil`, not only `holdExpiresAt`. The UI must explain that the seat remains held through grace and may end earlier than the nominal 12-minute window if departure is near.

---

## 2C. Admin journey

```mermaid
flowchart TD
    A[Staff login] --> B{Admin role and active account?}
    B -- No --> C[Access denied or password reset required]
    B -- Yes --> D[Admin dashboard]
    D --> E{Choose action}
    E --> F[Manage stations]
    E --> G[Manage trains and operator assignments]
    E --> H[Manage route drafts and published versions]
    E --> I[Create or cancel schedules]
    E --> J[Search bookings/users/payments]
    E --> K[Resolve flagged payments]
    E --> L[View sales/occupancy/audit reports]
    F --> F1[Create/read/update/deactivate]
    G --> G1[Create/read/update/reassign]
    H --> H1[Validate stops and fare, publish immutable route]
    I --> I1[Generate seats or queue schedule cancellation]
    J --> J1[Require audit reason for PII views]
    K --> K1[Compare provider evidence, add note, audit resolution]
    L --> L1[Operator-independent platform-wide read models]
```

Admin success and failure points:

| Workflow | Success | Failure or alternative |
|---|---|---|
| Staff authentication | Admin role and active session | Locked account, suspended account, or password-reset-required state |
| User management | Role/status change is audited | Last admin cannot be demoted/suspended; invalid role rejected |
| Catalog | Station/train/route/schedule state changes correctly | Ownership reassignment, duplicate schedule, unpublished route, or invalid stop order |
| Booking lookup | PNR/email/date search and audited PII view | Missing reason `400`; non-existent or unauthorized result is hidden |
| Schedule cancellation | `202` and bounded outbox fan-out | Already cancelled is idempotent; origin-departure cutoff blocks cancellation |
| Flagged payment | Offline resolution note and audit record | No refund or provider-refund call; payment state remains unchanged unless explicitly resolved offline |
| Reports | Platform-wide sales or occupancy totals | Invalid range or empty result |

---

## 2D. Train Operator journey

```mermaid
flowchart TD
    A[Staff login] --> B{Train Operator role and active account?}
    B -- No --> C[Access denied or password reset required]
    B -- Yes --> D[Operator dashboard]
    D --> E{Owned trains?}
    E -- No --> F[Empty assigned-train state]
    E -- Yes --> G[Select owned train]
    G --> H{Choose action}
    H --> I[Manage coach/name details]
    H --> J[Create/edit draft route]
    H --> K[Publish route]
    H --> L[Create schedule]
    H --> M[View seats/bookings]
    H --> N[Cancel owned schedule]
    H --> O[View owned sales/occupancy]
    I --> P[Save if no future snapshot conflict]
    J --> Q[Validate ordered stops and flat fare]
    K --> R[Immutable route available to owned train]
    L --> S[Generate seat documents]
    M --> T[Require audit reason for PII]
    N --> U[Reason + 202 cancellation fan-out]
    O --> V[Server-scoped report for owned trains]
```

Train Operator restrictions:

- A Train Operator can access only trains where `operatorUserId` equals the caller.
- A route or schedule created for another operator's train is denied.
- PII and booking access require `X-Audit-Reason`.
- Sales and occupancy reports are server-side scoped to owned trains.
- Schedule cancellation uses the same no-refund, batched fan-out behavior as Admin.

---

## 3. UF-01 — Register and verify email

```mermaid
flowchart TD
    A[Open /register] --> B[Enter name, email, phone, password]
    B --> C{Valid?}
    C -- No --> C1[Inline field errors] --> B
    C -- Yes --> D[POST /auth/register]
    D --> E[201: check your email]
    E --> F[Open verification link]
    F --> G[POST /auth/verify-email]
    G --> H{Token valid?}
    H -- No --> H1[Show expired link + resend] --> E
    H -- Yes --> I[Email verified]
    I --> J[Log in]
```

Rules and copy:

- Password minimum 8 characters; show a strength hint.
- Do not reveal whether an email is already registered on the resend screen.
- Verification link expires in 24 hours.
- The user cannot book before verification (`403 EMAIL_NOT_VERIFIED`).

Failure branches:

| Case | UX |
|---|---|
| Email already registered | “If this email is new, check your inbox. If you already have an account, log in.” (no enumeration) |
| Email delivery delayed | “Resend verification” with a 60-second cooldown |
| Token expired | Resend option |
| Token reused | “This link has already been used. Log in or resend.” |

**Current build note.** Sign-up creates the account and signs the passenger in immediately; email verification is not enforced in the interim build. The success screen offers **Search trains** (`/search`) and **Go to dashboard** (`/dashboard`, which resolves the role console) instead of dropping the passenger straight into search.

---

## 4. UF-02 — Log in / reset password

```mermaid
flowchart TD
    A[Open /login] --> B[Email + password]
    B --> C{Valid?}
    C -- No --> C1[Generic error + attempts remaining?] --> B
    C -- Yes --> D[Set refresh cookie + return access token]
    D --> E{Email verified?}
    E -- No --> E1[Banner: verify to book]
    E -- Yes --> F[Redirect to search or intended page]
    B --> G[Forgot password]
    G --> H[POST /auth/forgot-password]
    H --> I[Always: check your email]
    I --> J[Reset link 30 min]
    J --> K[Set new password]
    K --> L[All sessions revoked]
```

Failure branches:

| Case | Behaviour |
|---|---|
| Wrong password | Generic “Email or password is incorrect” |
| 5 failures in 15 min | `423 ACCOUNT_LOCKED`; show unlock time |
| Expired reset token | Request a new link |
| Password reuse | Reject if it matches the current password |
| Suspended account | “This account is suspended. Contact support.” |

**Current build note.** A successful sign-in opens the account's own dashboard (`/dashboard/passenger`, `/dashboard/operator`, or `/dashboard/admin`). A valid `redirect` query parameter still wins, so returning to a booking or payment step is preserved. Signing out from the header, account menu, or console sidebar clears the session and navigates to `/register`.

---

## 5. UF-03 — Search trips

```mermaid
flowchart TD
    A[Home: from, to, date, passengers] --> B[GET /trips/search]
    B --> C{Results?}
    C -- Yes --> D[List trips: time, duration, fare, seats left]
    C -- No --> E[Empty state + nearby dates]
    D --> F[Select trip]
    F --> G[GET /trips/:id?from=&to=]
    G --> H[Trip detail + seat option]
```

UX details:

- Default origin/destination from the most recent search (local storage).
- Date picker defaults to today; past dates disabled.
- Show “Sold out” when `availableSeats < passengers`.
- Show the flat fare per passenger and the total for the selected passenger count.
- If the date is today and departure is within 5 minutes, show “Booking closed for this trip.”
- No class filter (no classes exist).
- No filters for operator (single operator).

Failure branches:

| Case | UX |
|---|---|
| Invalid station pair | Inline error: “Destination must come after origin.” |
| No trips | “No trains found. Try another date.” |
| API error | Retry button; preserve inputs |
| Sold out | Disable selection; suggest another date |

**Current build note.** The public home page pairs the hero search form with a railway photograph and four landing sections: how it works, popular routes, why RTBS, and a closing call to action. The popular-route cards prefill `/search` with a corridor, today's Dhaka date, and one passenger. The header's **My bookings** link resolves to the signed-in account's own bookings page (`/dashboard/{role}/bookings`); guests are sent to sign in first and returned through `/bookings`.

---

## 6. UF-04 — Choose seats

```mermaid
flowchart TD
    A[Trip detail] --> B{Seat mode}
    B -- Auto --> C[Continue with auto-assign]
    B -- Choose seats --> D[GET seat-map]
    D --> E[Coach/seat grid]
    E --> F[Select up to N seats]
    F --> G{Exactly N selected?}
    G -- No --> F
    G -- Yes --> H[Continue]
    C --> I[Passenger details]
    H --> I
```

UX details:

- Seat map shows available/unavailable for the chosen segment only.
- Unavailable seats are disabled with an accessible label (“Seat 12, unavailable”).
- The number of selectable seats equals the passenger count.
- “Auto-assign” remains available even after opening the map.
- Position preference (window/aisle) is a dropdown; labelled “best effort.”
- A note: “Seats are not guaranteed to be adjacent.”

Failure branches:

| Case | UX |
|---|---|
| Seat taken between load and submit | Return to map with a toast; refresh availability |
| Fewer seats than passengers | Disable specific selection; offer auto-assign or fewer passengers |
| Seat map fails | Fall back to auto-assign |

---

## 7. UF-05 — Create booking and hold

```mermaid
flowchart TD
    A[Passenger details] --> B[Review]
    B --> C[POST /bookings + Idempotency-Key]
    C --> D{201?}
    D -- Yes --> E[Booking pending_payment + hold countdown]
    D -- 409 ACTIVE_HOLD_EXISTS --> F[Resume or cancel existing hold]
    D -- 409 SEAT_UNAVAILABLE --> G[Refresh seats and retry]
    D -- 409 BOOKING_CLOSED --> H[Explain cutoff]
    E --> I[Pay now]
```

Passenger form:

- 1–4 passengers; add/remove rows.
- Fields: full name, age (1–120), gender.
- Booking contact: account email (read-only) and phone (editable, prefilled).
- Fare summary: `fare × passengers = total`; no fee/tax lines.

Review screen must show:

- Train, date, boarding/destination stations, departure/arrival.
- Passenger names and seats (or “auto-assign”).
- Total in BDT.
- **“Fares are non-refundable. Cancelling releases your seats but does not return money.”**
- Checkbox: “I understand the no-refund policy.” (required)

After creation:

- Show a countdown to `paymentGraceUntil` (not just `holdExpiresAt`).
- Explain: “Seats are held for 10 minutes. Pay before the countdown ends (up to 12 minutes; less if departure is near).”
- Provide “Pay now” and “Cancel booking.”

Failure branches:

| Case | Behaviour |
|---|---|
| Double-click submit | Idempotency key prevents duplicates |
| Active hold exists | Show existing booking with “Resume payment” / “Cancel and start over” |
| Seat conflict | Return to seat selection; no partial booking |
| Session expired | Redirect to login; preserve draft in session storage |
| Network timeout | Retry with the same idempotency key; show “Checking…” |

**Current build note.** The interim implementation stores the booking as `pending_payment` and redirects to `/payment/{id}` for review. When an open unpaid hold blocks a new booking (`409 ACTIVE_HOLD_EXISTS`), the passenger is sent to that hold's payment page; the booking page shows the same “Continue to payment” resume state before the form. Cancelling a hold is not implemented yet, so an open hold ends on its own at `paymentGraceUntil`.

---

## 8. UF-06 — Pay with SSLCOMMERZ

```mermaid
sequenceDiagram
    participant U as Passenger
    participant W as Web
    participant A as API
    participant P as SSLCOMMERZ
    U->>W: Pay now
    W->>A: POST /bookings/{id}/payment-session
    A->>P: Init payment
    P-->>A: GatewayPageURL
    A-->>W: gatewayUrl
    W->>P: Redirect to hosted checkout
    U->>P: Choose card/bKash/Nagad and pay
    P-->>U: Redirect to /webhooks/sslcommerz/success
    P->>A: IPN (server-to-server)
    A->>P: Validate val_id
    A->>A: Confirm booking
    A-->>W: Polling sees confirmed
    W-->>U: Ticket + PNR
```

UX details:

- Open checkout in the same tab; show a “Do not close this window” message.
- On return, poll `GET /bookings/{id}` every 2 seconds for up to 60 seconds.
- If still `pending_payment`, show: “We are confirming your payment. This can take a minute. You can safely close this page; we will email your ticket.”
- Never show “Payment successful” based only on the redirect.

Failure branches:

| Case | UX |
|---|---|
| User cancels checkout | Booking remains pending; “Payment not completed. Try again before the timer ends.” |
| Payment fails | Show provider reason (sanitised); retry allowed |
| IPN delayed | Pending state + email when confirmed |
| Paid after expiry | “Your payment arrived after the seats were released. Our team will contact you.” (payment flagged) |
| Duplicate payment | Same message; admin resolves offline |
| Gateway unavailable | `502`; retry; hold continues |

**Current build note.** `Payment Now` posts the booking id to the interim `/payments/init` endpoint through a server action. The API loads that booking, charges its stored total, and starts the SSLCOMMERZ sandbox session. The gateway returns by POSTing to the API's `/payments/success`, `/payments/fail`, or `/payments/cancel` handler, which redirects to `/payment/success`, `/payment/fail`, or `/payment/cancel` on the web app. The success handler validates `val_id` with SSLCOMMERZ and confirms the booking only when the status, amount, and currency match; otherwise it redirects to the failure page and leaves the booking unpaid. Fail and cancel never change booking state. The fail page does not display the gateway's raw failure reason or claim that no debit occurred, because nothing has validated the attempt yet.

---

## 9. UF-07 — View booking and ticket

```mermaid
flowchart TD
    A[My bookings] --> B[GET /bookings]
    B --> C[Booking detail]
    C --> D{Status}
    D -- pending_payment --> E[Countdown + Pay / Cancel]
    D -- confirmed --> F[Ticket + PNR + seats + Cancel]
    D -- cancelled --> G[Cancelled notice, no refund]
    D -- expired --> H[Expired notice + Search again]
```

Ticket contents:

- PNR (large, copyable).
- Train number/name, service date.
- Boarding station, destination, departure/arrival.
- Passenger names, ages, coach/seat.
- Total paid.
- “Non-refundable” notice.
- Print button (browser print); PDF/QR deferred (D-25).

Access:

- Owner login required (D-17).
- Staff lookup by PNR is audited.
- A shared link is not supported.

**Current build note.** The passenger console's My bookings page (`/dashboard/passenger/bookings`) lists every booking for the signed-in passenger, newest first, with the train, route, journey date, status (Unpaid, Confirmed, Cancelled, Expired), PNR, passengers, fare, and hold deadline. Unpaid bookings link back to the payment page. Booking detail, ticket, cancel, and PNR lookup routes are not built yet.

---

## 10. UF-08 — Cancel booking (no refund)

```mermaid
flowchart TD
    A[Booking detail] --> B[Cancel booking]
    B --> C[Warning modal]
    C --> D{User confirms?}
    D -- No --> A
    D -- Yes --> E[POST /bookings/{id}/cancel]
    E --> F{200?}
    F -- Yes --> G[Cancelled: seats released, no money returned]
    F -- 409 --> H[Explain: already departed / not cancellable]
```

For a **pending hold** (no payment taken), the action is “Cancel hold” and the copy is: “This releases your seats. No payment was taken.”

Warning modal copy for a **confirmed (paid)** booking (required):

> **This cancellation is final and non-refundable.**
> You will not receive any money back. Your seats will be released for other passengers.
>
> [Keep booking] [Cancel and forfeit fare]

UX details:

- Require typing `CANCEL` for every confirmed (paid) cancellation; pending holds use a single confirm.
- After cancellation, show the amount forfeited and a link to search again.
- Send a cancellation email.
- Do not show a “refund pending” state.

Failure branches:

| Case | Behaviour |
|---|---|
| Already cancelled | Show current state; no error |
| After departure | Disable button; “This trip has departed.” |
| Network error | Retry; idempotent |
| Staff cancels | Passenger sees “Cancelled by operator” + reason |

---

## 11. UF-09 — Create train, route, and schedule

```mermaid
flowchart TD
    A[Admin/Operator console] --> B[Create or select train]
    B --> C[Define coach templates]
    C --> D[Create route draft]
    D --> E[Add stops in order + flat fare]
    E --> F[Publish route]
    F --> G[Create schedule: date + departure time]
    G --> H[Generate seats]
    H --> I[Schedule visible in search]
```

Rules:

- Train Operator sees only own trains; Admin sees all.
- Route stops must be in increasing order with increasing offsets.
- Fare is per passenger for the whole route.
- A schedule requires a published route.
- One schedule per train per date.
- Seat generation uses the train's coach templates at creation time.
- A schedule can be edited only before its first booking.

Failure branches:

| Case | Behaviour |
|---|---|
| Duplicate schedule | `409`; show existing schedule |
| Invalid stop order | Inline error |
| Unpublished route | Block schedule creation |
| Seat generation fails | Abort schedule creation; no partial seats |
| Operator edits another operator's train | `403` |

**Current build note.** The trains console lists trains with Add, View, Edit, and Delete. Admin rows also have a **Tickets** action that opens `/dashboard/admin/trains/{trainId}/tickets`; that page loads the train's bookings from the interim `GET /bookings/train/{trainId}` and shows them in a table (PNR, passengers, journey, status, total, booked time). It reads the `bookings` collection only — no train or user aggregation.

---

## 12. UF-10 — Cancel a schedule

```mermaid
flowchart TD
    A[Schedule detail] --> B[Cancel schedule]
    B --> C[Enter reason]
    C --> D[POST /admin/schedules/:id/cancel]
    D --> E[202: cancellation queued]
    E --> F[Cron cancels bookings in batches]
    F --> G[Emails sent]
    G --> H[No refunds issued]
```

UX details:

- Show affected booking count before confirming.
- Require a reason (10–500 chars).
- Explain: “Passengers will be notified. No refunds will be issued automatically.”
- After `202`, show progress (“Cancelling 37 bookings…”) and refresh.
- Admin can see failures in the audit log.

Failure branches:

| Case | Behaviour |
|---|---|
| Already cancelled | Idempotent success |
| After departure | `409` |
| Cron backlog | Show “Processing”; bookings cancel on the next run |
| Payment in flight | Payment is flagged when it arrives |

---

## 13. UF-11 — Resolve a flagged payment

```mermaid
flowchart TD
    A[Admin: flagged payments] --> B[Open payment]
    B --> C[Compare with SSLCOMMERZ dashboard]
    C --> D{Resolution}
    D -- Record external resolution --> E[Add bank/dispute reference + mark resolved]
    D -- Confirm duplicate or mismatch reason --> F[Add resolution note + mark resolved]
    D -- Close as no-money-impact --> G[Add reason + mark resolved]
```

Rules:

- Flagged reasons: paid after expiry, duplicate payment, amount mismatch, orphan `tran_id`.
- The API does not call a refund endpoint.
- Every resolution requires a note and is audited.
- Passenger communication is manual in MVP.

---

## 14. UF-12 — View sales and occupancy

```mermaid
flowchart TD
    A[Reports] --> B{Report type}
    B -- Sales --> C[Date range + optional train]
    B -- Occupancy --> D[Date + optional train]
    C --> E[Totals + daily series]
    D --> F[Per-schedule load factor]
```

UX details:

- Default range: last 7 days.
- Currency formatted as `৳1,200.00`.
- Sales include cancelled bookings because there are no refunds.
- Occupancy shows capacity vs occupied seat-segments.
- Operator scope is enforced server-side.
- Empty state: “No sales in this period.”

---

## 15. UF-13 — Look up a booking by PNR

```mermaid
flowchart TD
    A[Staff: Find booking] --> B[Enter PNR or email]
    B --> C[GET /admin/bookings?pnr=...]
    C --> D{Found?}
    D -- Yes --> E[Booking detail + audit record]
    D -- No --> F[Not found]
```

Rules:

- Staff must enter a reason for viewing PII.
- The audit record includes actor, PNR, reason, and timestamp.
- Train Operators can only see bookings on their trains.
- Passengers cannot use this endpoint; they use `/bookings/by-pnr/{pnr}` for their own bookings.

---

## 16. Cross-cutting UX states

| State | Treatment |
|---|---|
| Loading | Skeletons for lists; spinner for actions |
| Empty | Helpful message + primary action |
| Error | Plain-language message + retry; never expose stack traces |
| Offline | Banner: “You are offline. Reconnect to continue.” |
| Session expired | Redirect to login with return path |
| Rate limited | “Too many attempts. Try again in X seconds.” |
| Maintenance | Static page with status link |

### 16.1 Copy rules

- Never say “refund” except to say it is not available.
- Use “fare is forfeited” / “no money will be returned.”
- Use “held” for the 10-minute window; “confirming” for the post-payment wait.
- Show amounts in BDT with two decimals.
- Avoid blaming the user; state what happened and what to do next.

---

## 17. Accessibility and responsiveness

- WCAG 2.2 AA target.
- Full keyboard navigation for search, seat map, forms, and modals.
- Seat map: each seat is a button with an accessible name and state; arrow-key navigation within a coach.
- Colour is never the only signal; use text/icon for available/unavailable/selected.
- Focus trap in modals; restore focus on close.
- Minimum 44×44 px touch targets.
- Form errors linked with `aria-describedby`; summary at the top on submit.
- Countdown uses `aria-live="polite"` but does not announce every second.
- Respect `prefers-reduced-motion`.
- Mobile-first layouts; seat map horizontally scrollable with sticky coach labels.
- Language: English-first; BDT formatting; Bengali localisation deferred.

**Current build note.** The web app supports light, dark, and system themes. A three-way switch sits in the site header (desktop and mobile menu) and in the console sidebar, with `system` as the default so the app follows `prefers-color-scheme`. `next-themes` stores the choice under the `theme` key and puts a `dark` class on `<html>`; every brand colour in `app/globals.css` resolves through a CSS variable, so components carry no per-theme classes. Inverted surfaces (hero, page headers, console sidebar, footer) use the `panel`/`panel-deep`/`on-panel` tokens and stay dark green with light copy in both themes. The header also keeps the `D` keyboard shortcut for toggling light and dark.

---

## 18. Flow-to-rule traceability

| Flow | Key rules |
|---|---|
| UF-01 | FR-AUTH-01, BR-BOOK-03 |
| UF-02 | FR-AUTH-02/03, BR-ROLE-04 |
| UF-03 | FR-SEARCH-01/02, BR-SEG-09 |
| UF-04 | FR-BOOK-02, BR-SEAT-04/05/06 |
| UF-05 | FR-BOOK-01/03/04/05/06/08, BR-HOLD-01…13 |
| UF-06 | FR-PAY-01…07, BR-PAY-01…16 |
| UF-07 | FR-BOOK-05, BR-BOOK-09 |
| UF-08 | FR-CANCEL-01…05, BR-CANCEL-01…14 |
| UF-09 | FR-CAT-01…06 |
| UF-10 | FR-CAT-05, BR-SCHED-01…10 |
| UF-11 | FR-PAY-07 |
| UF-12 | FR-ADMIN-03, BR-REP-01…10 |
| UF-13 | FR-ADMIN-02, BR-ROLE-07 |

---

*End of User Flows. Revision 2 reflects the locked MVP. No application code has been written.*
