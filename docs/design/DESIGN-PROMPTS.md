# RTBS — Step-by-Step UI Design Prompt Playbook

> **Status:** Proposed design guidance. This is not approved application code and does not change scope.
>
> **Purpose:** A copy-paste prompt sequence for designing the approved RTBS screens, one step at a time, against the existing documentation.
>
> **Owner approval:** Required before any prompt output becomes implementation. The `T-001` gate in `docs/project-planning/MASTER-TASK-BOARD.md` still applies.

---

## 1. How to use this file

1. Run the prompts **in order**. Steps 01–03 build the design system; 04–13 apply it screen by screen; 14–16 verify and hand off.
2. Run **one step per session** and review the output before continuing.
3. Start every new design session with **Step 00**. It carries the product constraints a design agent will otherwise invent wrongly.
4. Feed the agent the documents named in each step. The docs are the source of truth; the prompt is only a brief.
5. Every screen must trace to a `UF-*` flow in `docs/01-product/USER-FLOWS.md` and a `FR-*` requirement in `docs/00-governance/PRD.md`. If it does not, it is out of scope.
6. **Design only.** No React, no Tailwind, no component code until the execution board authorises it. Outputs are specs, tokens, wireframes, and copy.
7. Approved stack to design *for*: Next.js App Router + TypeScript + Tailwind CSS + Radix-style headless primitives (`docs/02-architecture/TECH-STACK.md` §3). Do not design for a component kit that is not approved.

---

## 2. Step 00 — Session brief (paste first, every time)

```text
You are designing the interface for RTBS (Railway Ticket Booking System), a
single-operator railway ticketing web application for Bangladesh.

The product: a passenger searches trips by origin, destination, date, and
passenger count; picks seats (or accepts auto-assign); holds them for 10
minutes; pays through SSLCOMMERZ hosted checkout; and receives a ticket with a
PNR. Staff manage stations, trains, coach templates, routes, schedules,
bookings, flagged payments, reports, and audit.

Non-negotiable product truths — do not contradict, soften, or redesign these:

- Currency is BDT, stored as integer poisha, displayed as ৳1,200.00 (two
  decimals). There is no VAT, no service fee, and no fare classes.
- Every passenger pays the same flat fare and occupies one seat.
- 1–4 passengers per booking. Passenger ages are 1–120. Gender values are
  male, female, other.
- One booking holds seats for 10 minutes, plus a 2-minute grace, capped at the
  boarding station's departure time. Only one active hold per user.
- Booking closes 5 minutes before boarding-station departure.
- There are no refunds, ever. Cancelling releases seats and returns no money.
  No screen may imply a refund, a refund status, or a refund timeline.
- Payment is SSLCOMMERZ hosted checkout. A browser redirect never proves
  payment; the UI shows "confirming" until the API says confirmed.
- PNR is 10 characters from ABCDEFGHJKLMNPQRSTUVWXYZ23456789 — no I, O, 0, 1.
- Roles: passenger, train_operator, admin. There is one railway operator.
  Train Operators see only their own trains and their bookings.
- Booking statuses: pending_payment, confirmed, cancelled, expired.
  Payment statuses: initiated, pending, succeeded, failed, cancelled, flagged.
- English-first. Bengali localisation is deferred.
- WCAG 2.2 AA. Mobile-first. 44x44 px minimum targets. Reduced motion
  respected. Colour is never the only signal.

Hard constraints on your output:
- Design only. No framework code, no CSS, no component implementation.
- Do not add features, screens, filters, fields, statuses, or settings that
  are not in the brief or the documents I give you.
- Do not propose refunds, partial payments, waitlists, quotas, loyalty,
  bundles, fare classes, or seat classes. They do not exist in this product.
- When something is genuinely undecided, say so and list it as an open
  question instead of inventing an answer.

For every screen, state: the goal, the primary action, the states, the copy,
the accessibility behaviour, and the failure cases.
```

---

## 3. Step 01 — Visual direction and design tokens

**Goal:** One deliberate visual identity for RTBS, expressed as tokens.
**Grounding:** `docs/00-governance/PRD.md` §1, `docs/01-product/USER-FLOWS.md` §16.1 and §17, `docs/02-architecture/TECH-STACK.md` §3.

```text
Propose three distinct visual directions for RTBS. Each must come from the
subject's own world, not from a generic web-app aesthetic. Consider the
material culture of Bangladeshi rail travel: printed cardboard tickets and
their punch marks, platform departure boards, timetable ledgers, coach and
seat stencils, station signage, and the visual rhythm of a journey over
segments.

For each direction give:
1. A name and one sentence of intent.
2. A palette of 5–6 named hex values with the role of each (surface, text,
   accent, seat states, danger, success).
3. Two typefaces maximum, with the specific role of each and why they suit
   Bangladesh railway ticketing in English. Include the fallback stack.
4. A layout concept in one sentence plus a rough ASCII wireframe of the search
   results screen.
5. The one memorable element of the design, and what it is doing for the user.
6. One risk of the direction.

Then critique all three against this list of over-used defaults and reject any
direction that depends on them:
- warm cream background with a high-contrast serif and a terracotta accent;
- near-black background with a single acid or vermilion accent;
- broadsheet layout with hairline rules and dense newspaper columns;
- every block rendered as an identical rounded card with the same soft shadow;
- tracked all-caps labels above every heading, middle-dot meta strings, or a
  "→" appended to button and link text.

Pick one direction and justify it in three sentences.

Then produce tokens for the chosen direction:
- colour (with contrast notes for text on each surface, targeting 4.5:1 body
  and 3:1 large text);
- type scale (sizes, line heights, weights, measure limits);
- spacing scale, radii, border widths, elevation;
- motion durations and easings, plus the reduced-motion fallback;
- seat states (available, unavailable, selected, held-by-you, unknown) as
  colour + icon + text, never colour alone.

Deliver as a table I can hand to a developer. Do not write code.
```

**Done when:** one approved direction, a complete token table, and every seat state distinguishable without colour.

---

## 4. Step 02 — Application shell and navigation

**Goal:** Two shells — public/passenger and staff — with correct entry points.
**Grounding:** `docs/01-product/USER-FLOWS.md` §2A (role entry points), §16 (cross-cutting states).

```text
Design the application shell for RTBS using the approved tokens.

Public / passenger shell:
- Header: brand, Search, My bookings, and either Log in or the signed-in
  account menu. Passenger and unauthenticated users share this shell.
- Footer: minimal, no invented legal pages beyond what the docs mention.
- A visible "Skip to main content" link as the first focusable element.
- An offline banner and a maintenance state, both non-blocking.

Staff shell (train_operator and admin):
- Separate navigation, visually distinct from the passenger shell.
- Admin navigation: Dashboard, Users, Stations, Trains, Routes, Schedules,
  Bookings, Payments, Reports, Audit.
- Train Operator navigation: Dashboard, Trains, Routes, Schedules, Bookings,
  Reports. Do not show Users, Payments, or Audit to operators.
- The signed-in role and scope must be visible, because operators see only
  their own trains.

Both shells:
- Session-expired behaviour: redirect to /login with a return path, and a
  message that the session ended.
- Rate-limited behaviour: "Too many attempts. Try again in X seconds."
- Mobile: collapse navigation into a menu that traps focus, closes on Escape,
  and restores focus to the trigger.
- Print styles: the passenger ticket must print legibly on A4 without
  navigation, buttons, or the offline banner.

Deliver annotated wireframes for: public header, staff header, mobile menu
open, offline banner, and the signed-in account menu. State the focus order
for the header in tab order.
```

**Done when:** role-appropriate navigation is explicit, and the print and session states are specified.

---

## 5. Step 03 — Component inventory and state behaviour

**Goal:** A small, complete component set — no kit.
**Grounding:** `docs/01-product/USER-FLOWS.md` §16, §17; `docs/04-api/API-ERRORS.md`.

```text
Define the RTBS component inventory. Keep it small: only components that are
reused. For each component give anatomy, sizes, states, token references,
keyboard behaviour, and accessible name/role guidance.

Required components:
- Button: primary, secondary, destructive, quiet. Plus loading and disabled.
- Text input, password input, select, date picker, checkbox, radio group.
- Form field wrapper: label, help text, inline error with aria-describedby,
  required indicator, and an error summary that appears at the top on submit.
- Passenger row editor: add/remove, 1–4 rows, with the removed-row focus rule.
- Seat button: available, unavailable, selected, held-by-you, selected-limit-
  reached. Each needs an accessible name including coach, seat number, and
  state, for example "Coach B, seat 12, unavailable".
- Status badge for the four booking statuses and six payment statuses. Badges
  are text plus a shape or icon, not colour alone.
- Countdown: shows minutes and seconds to paymentGraceUntil, uses
  aria-live="polite", and does not announce every second.
- Modal/dialog: focus trap, Escape to close, restore focus, and a labelled
  title and description.
- Toast: polite for success, assertive for failure, dismissible.
- Empty state, loading skeleton, inline error, full-page error.
- Data table for staff lists: sortable headers where the API allows sorting,
  row actions, and a mobile stacked layout.
- Fare summary: fare per passenger × passengers = total, no fee or tax rows.
- Audit-reason field: 10–500 characters, required before revealing PII.
- Tabs, if used, with correct roles and arrow-key navigation.

For each component, list the states that must exist and the states that must
not exist — for example, there is no "refund pending" badge and no "partially
paid" fare line.

Deliver a single reference sheet: component, purpose, states, a11y notes.
```

**Done when:** no component implies a non-existent business state, and every interactive element has a keyboard path.

---

## 6. Step 04 — Trip search (UF-03)

**Goal:** Segment-aware search that never implies unavailable inventory.
**Route:** `/search`. **Grounding:** `USER-FLOWS.md` §5, `PRD.md` FR-SEARCH-*, `BUSINESS-RULES.md` §3–4.

```text
Design the trip search screen at /search.

Search form:
- Origin and destination station selectors, date, passenger count (1–4).
- The date defaults to today and past dates are disabled.
- No class filter, no operator filter, no fare-range filter. None of these
  concepts exist.
- Inline validation: "Destination must come after origin."
- On submit, keep the entered values visible and show results beneath.

Results:
- One row or card per schedule: departure time and station, arrival time and
  station, journey duration, seats available for the requested segment, flat
  fare per passenger, and the total for the selected passenger count.
- Show "Sold out" when remaining seats are fewer than the passenger count, and
  disable selection.
- If the trip is within 5 minutes of boarding-station departure, show
  "Booking closed for this trip." and disable it.
- Results are segment-aware: the same schedule may be available for a
  different station pair. Never show a generic "seats left on train" number
  that implies whole-route availability.
- Empty: "No trains found. Try another date." with the date control in reach.
- API failure: plain-language message and a retry that preserves inputs.

Accessibility and layout:
- Result rows must be reachable and selectable by keyboard.
- Times must not rely on colour to distinguish departure from arrival.
- Mobile: the form stacks; the result row keeps fare and the select action
  visible without horizontal scrolling.

Deliver: desktop and mobile wireframes, the result row anatomy, every state
(default, validating, loading, results, empty, sold out, closed, error), and
the exact copy.
```

**Done when:** sold-out and cutoff states are distinguishable, and no number implies whole-route availability.

---

## 7. Step 05 — Trip detail and seat map (UF-04)

**Goal:** Auto-assign by default, with an optional, accessible seat map.
**Route:** `/trips/[scheduleId]` and `/trips/[scheduleId]/seats`.
**Grounding:** `USER-FLOWS.md` §6, `BUSINESS-RULES.md` §5, §17 accessibility.

```text
Design trip detail and the optional seat map.

Trip detail:
- Journey summary: train number and name, service date, boarding and
  destination stations, departure and arrival times, duration.
- Flat fare per passenger and the total for the chosen passenger count.
- Two paths of equal visual weight: "Auto-assign seats" (default) and
  "Choose seats".
- State plainly: "Seats are not guaranteed to be adjacent."

Seat map:
- Availability is for the chosen segment only. Say so on the screen.
- Group by coach with sticky coach labels. Horizontally scrollable on mobile
  without trapping vertical scroll.
- Seat buttons use the five approved states. Unavailable seats are disabled
  with an accessible name such as "Coach B, seat 12, unavailable".
- The number of selectable seats equals the passenger count. When the limit is
  reached, remaining available seats become unavailable-for-selection with a
  visible reason rather than silently ignoring taps.
- A position preference control (window / aisle / no preference) labelled
  "best effort". It is a hint, not a guarantee.
- A seat legend with icon and text, not colour alone.
- Arrow-key movement within a coach, Home/End to first/last seat, Enter or
  Space to toggle. Keep the visible focus ring strong.
- "Auto-assign" stays available even after opening the map.
- If a seat is taken between load and submit, return to the map with a toast
  and refreshed availability. Never keep a stale selection marked available.
- If the map fails to load, fall back to auto-assign.

Deliver: trip detail wireframe, seat map desktop and mobile, the seat state
matrix, the keyboard interaction spec, and the conflict-recovery state.
```

**Done when:** the map never exposes passenger identity or booking IDs, and keyboard-only selection is fully specified.

---

## 8. Step 06 — Passenger details and review (UF-05)

**Goal:** A short form that makes the no-refund rule unavoidable before payment.
**Grounding:** `USER-FLOWS.md` §7, `BUSINESS-RULES.md` §7, `API-ERRORS.md` §4.

```text
Design passenger details and the review step.

Passenger form:
- 1–4 passenger rows with add and remove. Removing a row moves focus to the
  next sensible control, never to the page top.
- Fields per passenger: full name (1–100 characters), age (1–120, integer),
  gender (male, female, other).
- Booking contact: account email shown read-only, phone editable and
  prefilled.
- Fare summary: fare × passengers = total, in BDT with two decimals. No fee,
  tax, or discount lines exist.

Review step:
- Train, date, boarding and destination stations, departure and arrival.
- Passenger names with seats, or "auto-assign" where seats are not chosen.
- Total in BDT.
- The required warning, verbatim: "Fares are non-refundable. Cancelling
  releases your seats but does not return money."
- A required checkbox: "I understand the no-refund policy."
- Primary action "Continue to payment". The button disables while submitting
  and shows "Checking…" on timeout.

States to design:
- Validation errors per field, plus the top-of-form error summary.
- Active hold already exists: "You already have seats held" with "Resume
  payment" and "Cancel and start over".
- Seat conflict on submit: return to seat selection, no partial booking.
- Booking closed: explain the 5-minute cutoff.
- Session expired: redirect to login, preserve the draft locally, and say the
  draft was kept.

Deliver: desktop and mobile wireframes for the form and review, the error
summary behaviour, and the four failure states.
```

**Done when:** the no-refund acknowledgement is required and the fare summary has no invented line items.

---

## 9. Step 07 — Hold, countdown, and SSLCOMMERZ payment (UF-06)

**Goal:** An honest payment experience that never claims success early.
**Grounding:** `USER-FLOWS.md` §8, `BUSINESS-RULES.md` §6, §8.

```text
Design the hold and payment experience.

After the booking is created:
- Show that seats are held, with a countdown to paymentGraceUntil — not to the
  raw hold expiry. Copy: "Seats are held for 10 minutes. Pay before the
  countdown ends (up to 12 minutes; less if departure is near)."
- Primary action "Pay now". Secondary "Cancel booking", which opens the
  pending-hold variant of the cancellation dialog.
- The countdown uses aria-live="polite" and announces at most minute
  boundaries, never every second.
- When the countdown reaches zero, the screen moves to an expired state with
  "Search again". Do not show a spinning payment state after expiry.

Payment:
- "Pay now" requests a payment session and redirects to SSLCOMMERZ hosted
  checkout in the same tab.
- Before the redirect, show a brief interstitial: "You are going to
  SSLCOMMERZ to pay. Do not close this window."
- On return, show a "Confirming your payment" state and poll for up to 60
  seconds. Copy: "We are confirming your payment. This can take a minute. You
  can safely close this page; we will email your ticket."
- Never render "Payment successful" from the redirect alone. Success appears
  only when the booking is confirmed.
- Provider failure: sanitised reason plus retry, while the hold continues.
- User abandons checkout: "Payment not completed. Try again before the timer
  ends."
- Paid after expiry or duplicate payment: "Your payment arrived after the
  seats were released. Our team will contact you." Do not call this a refund
  and do not promise a timeline.
- Gateway unavailable: plain-language retry, no stack traces.

Deliver: the hold screen, the redirect interstitial, confirming, confirmed,
failed, abandoned, expired, and paid-after-expiry states, with exact copy and
the countdown's a11y behaviour.
```

**Done when:** no state asserts payment success without server confirmation, and no state uses the word "refund" except to deny it.

---

## 10. Step 08 — Booking detail and ticket (UF-07)

**Goal:** A ticket that reads clearly on screen, on paper, and at a gate.
**Grounding:** `USER-FLOWS.md` §9, `DATABASE.md` PNR rules.

```text
Design "My bookings", booking detail, and the ticket.

My bookings:
- List of the passenger's bookings with status, journey summary, date, total,
  and the single next action for that status.
- pending_payment: countdown and "Pay now".
- confirmed: "View ticket".
- cancelled: "Cancelled — fare forfeited", no refund language.
- expired: "Seats released" and "Search again".
- Empty state invites a search.

Ticket:
- PNR prominent and copyable, set in a face where 0/O and 1/I cannot be
  confused. The PNR uses only ABCDEFGHJKLMNPQRSTUVWXYZ23456789.
- Train number and name, service date, boarding and destination stations,
  departure and arrival.
- Passenger names, ages, coach and seat.
- Total paid in BDT.
- "Non-refundable" notice, stated once, clearly.
- A print button that uses browser print. There is no PDF and no QR code —
  both are deferred, so do not design space for them.
- Print stylesheet: A4, no navigation, no buttons, PNR and journey legible in
  black and white.

Other states:
- Confirmed but email delivery failed: no passenger-facing error; the ticket
  is still valid on screen.
- Cancelled by operator: show "Cancelled by operator" with the reason.
- Cancelled by passenger: show the forfeited amount.

Deliver: list, detail, ticket, print preview, and the four status variants.
```

**Done when:** the print output is specified and no deferred artifact (PDF/QR) appears.

---

## 11. Step 09 — Cancellation (UF-08)

**Goal:** A final, unambiguous confirmation with no refund implication.
**Grounding:** `USER-FLOWS.md` §10, `BUSINESS-RULES.md` §9.

```text
Design cancellation for two cases.

Pending hold (no money taken):
- Title: "Cancel this hold?"
- Copy: "This releases your seats. No payment was taken."
- Actions: "Keep seats" and "Cancel hold".
- Single confirmation, no typing requirement.

Confirmed and paid:
- Title: "This cancellation is final and non-refundable."
- Copy: "You will not receive any money back. Your seats will be released for
  other passengers."
- Require typing CANCEL to enable the destructive action.
- Actions: "Keep booking" and "Cancel and forfeit fare".
- After success: show the forfeited amount and a link to search again.
- Show a cancellation confirmation that says the fare was forfeited. Do not
  show a "refund pending", "refund processed", or "amount credited" state
  anywhere.

Edge states:
- Already cancelled: show current state without an error.
- After departure: disable the action with "This trip has departed."
- Network failure: retry; the action is idempotent, so a second attempt is
  safe.
- Operator-cancelled schedule: passengers see "Cancelled by operator" and the
  reason, with no refund action.

Deliver: both dialogs, the typed-confirmation state, success, already-
cancelled, and after-departure states.
```

**Done when:** the paid path requires typing CANCEL and no refund state exists.

---

## 12. Step 10 — Authentication screens (UF-01, UF-02)

**Goal:** Correct entry, verification, and reset flows without account enumeration.
**Routes:** `/register`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password`.
**Grounding:** `USER-FLOWS.md` §3–4, `BUSINESS-RULES.md` §10, `SECURITY.md`.

```text
Design registration, login, email verification, forgot password, and reset
password.

Registration:
- Name, email, phone, password, confirm password, with a visible password
  requirement. Do not invent social login, phone OTP, or MFA — none exist.
- On success, a "check your email" screen with a resend action on a 60-second
  cooldown.

Login:
- Email and password, "Forgot password", and a link to register.
- Wrong credentials: "Email or password is incorrect." Never reveal whether
  the account exists.
- Locked account: explain the temporary lock and when to retry.
- Unverified email: explain that verification is required before booking, with
  a resend action.

Password reset:
- Request screen returns a generic confirmation regardless of whether the
  address exists.
- Reset screen shows password requirements and handles an expired or reused
  token with "This link has already been used or has expired. Request a new
  one."

Staff:
- Staff accounts are password-only. 12+ character passwords.
- A promoted passenger must reset their password before login. Design the
  "set a new password" state and the blocked-login explanation.
- Staff sessions end after 8 hours; show a clear session-ended message rather
  than a silent logout.

Deliver: five screens plus the resend, locked, unverified, reset-required,
and expired-token states, with exact copy.
```

**Done when:** no screen reveals account existence, and the staff reset-required path is designed.

---

## 13. Step 11 — Staff console: catalog and schedules (UF-09)

**Goal:** Create trains, routes, and schedules without exposing forbidden edits.
**Routes:** `/admin`, `/admin/stations`, `/admin/trains`, `/admin/routes`, `/admin/schedules`.
**Grounding:** `USER-FLOWS.md` §11, `BUSINESS-RULES.md` §10, route lifecycle decisions in `ARCHITECTURE-REVIEW.md` §8.2.

```text
Design the staff console for catalog and schedule management.

Dashboard:
- Admin: counts and shortcuts for users, schedules today, flagged payments,
  and recent audit activity.
- Train Operator: only their own trains, their schedules, and their bookings.
  Scope must be visible, for example "Showing trains you operate."

Stations:
- List with code, name, and status. Create and edit.

Trains and coach templates:
- Train number, name, operator, coach templates with coach labels and seat
  counts.
- A clear warning when a coach template is in use by an existing schedule, and
  a block on mutating it. Do not invent a versioning UI.

Routes:
- Draft and published states with an explicit lifecycle indicator.
- Stops in order with increasing sequence and offsets, plus one flat fare for
  the whole route.
- Validation: stops must be in order; the fare is per passenger.
- Publish action with a confirmation that names what becomes bookable.

Schedules:
- Requires a published route. One schedule per train per date.
- Create with date and departure time; seat generation happens at creation
  and is all-or-nothing.
- A schedule is editable only before its first booking. Show why editing is
  disabled once bookings exist.
- Duplicate schedule: show the existing schedule instead of a bare error.

Deliver: dashboard, station list and form, train and coach template editor,
route builder with draft and published states, schedule list and create form,
plus the disabled-edit and duplicate states. Specify which controls each role
sees.
```

**Done when:** operator scoping is visible on every list, and no mutation is offered that the rules forbid.

---

## 14. Step 12 — Schedule cancellation and flagged payments (UF-10, UF-11)

**Goal:** High-consequence staff actions with impact shown before confirmation.
**Routes:** `/admin/schedules/[scheduleId]`, `/admin/payments`.
**Grounding:** `USER-FLOWS.md` §12–13, `BUSINESS-RULES.md` §9.1.

```text
Design schedule cancellation and flagged payment resolution.

Schedule cancellation:
- Before confirming, show the affected booking count and the schedule.
- Require a reason of 10–500 characters.
- Copy: "Passengers will be notified. No refunds will be issued
  automatically."
- After submission the API returns 202. Show progress: "Cancelling 37
  bookings…" and a refresh action.
- Already cancelled is an idempotent success, not an error.
- After departure: blocked.

Flagged payments:
- A list with reason, amount, PNR if known, timestamp, and status.
- Flag reasons: paid after expiry, duplicate payment, amount mismatch, orphan
  transaction ID.
- Detail view compares the provider record with the local payment and lets an
  admin add a resolution note and mark it resolved.
- Resolution is audited. There is no refund action and no refund field.
- Make it obvious that resolution is a record of an offline action, not a
  money movement in this system.
- Empty state explains that flagged payments appear when a payment cannot be
  matched or arrives late.

Deliver: cancellation dialog with impact count and reason, the 202 progress
state, flagged list, flagged detail, and the resolution form.
```

**Done when:** impact is shown before a destructive action, and no refund control exists.

---

## 15. Step 13 — Reports, PNR lookup, and audit (UF-12, UF-13)

**Goal:** Read-only staff views with mandatory reason capture for PII.
**Routes:** `/admin/reports/sales`, `/admin/reports/occupancy`, `/admin/bookings`, `/admin/audit`.
**Grounding:** `USER-FLOWS.md` §14–15, `BUSINESS-RULES.md` §11, `SECURITY.md`.

```text
Design sales and occupancy reports, staff booking lookup, and the audit log.

Sales report:
- Date range defaulting to the last 7 days, optional train filter.
- Totals plus a daily series.
- Currency as ৳1,200.00.
- Cancelled bookings are included, because there are no refunds. Label this
  explicitly so nobody "fixes" it later.
- Empty state: "No sales in this period."

Occupancy report:
- Date and optional train filter.
- Per-schedule load factor showing capacity against occupied seat-segments.
- Empty state with the same tone.

Staff booking lookup:
- Search by PNR or email.
- Before any PII is shown, require an audit reason of 10–500 characters, in a
  step that cannot be skipped.
- Show the booking, the passenger details, and the payment state.
- Train Operators only see bookings on their own trains; the empty and denied
  states must not leak whether a booking exists.
- Every view writes an audit record: actor, PNR, reason, timestamp.

Audit log:
- Filter by actor, action, and date. Read-only. No edit or delete control.

Deliver: both reports, the reason gate, the lookup result and denied states,
and the audit list. Include the copy for the reason gate.
```

**Done when:** the reason gate is unskippable and operator scope is enforced visually and in copy.

---

## 16. Step 14 — Responsive and accessibility pass

**Goal:** WCAG 2.2 AA across every designed screen.
**Grounding:** `USER-FLOWS.md` §17, `PRD.md` NFR-A11Y-01, `TESTING.md` axe-core gate.

```text
Audit every screen designed so far against WCAG 2.2 AA and mobile-first
requirements. Produce a per-screen checklist, not general advice.

Check at minimum:
- Keyboard: every interactive element reachable in a logical order; visible
  focus; no keyboard trap except intentional modal traps; Escape closes
  overlays and restores focus.
- Seat map: arrow keys within a coach, Enter or Space toggles, Home/End first
  and last, state announced in the accessible name.
- Forms: labels programmatically associated, errors tied with
  aria-describedby, error summary focused on submit, required fields marked in
  text.
- Countdown: aria-live="polite", announces at most once per minute, and stays
  silent when the page is in a background tab.
- Colour: 4.5:1 for body text, 3:1 for large text and UI boundaries; seat
  states and booking statuses carry icon or text as well as colour.
- Targets: 44x44 px minimum, with adequate spacing for the seat grid.
- Reflow: 320 px wide, 400% zoom, no horizontal scrolling except the seat map,
  which scrolls inside its own container with sticky coach labels.
- Motion: prefers-reduced-motion removes entrance animation and countdown
  pulse.
- Print: ticket prints without chrome, in black and white, at A4.
- Content: headings in order, one h1 per page, descriptive page titles.

For each screen, list pass, fail, and what changes. Then give the five fixes
with the highest impact.
```

**Done when:** every screen has a pass/fail list and the seat map keyboard model is verified.

---

## 17. Step 15 — State and error matrix

**Goal:** Every API error has one designed treatment per screen.
**Grounding:** `docs/04-api/API-ERRORS.md` §3, `USER-FLOWS.md` §16.

```text
Build a matrix of API error codes against screens, and define the UI
treatment for each cell that can occur.

Codes: VALIDATION_ERROR, UNAUTHENTICATED, INVALID_CREDENTIALS,
EMAIL_NOT_VERIFIED, PASSWORD_RESET_REQUIRED, AUDIT_REASON_REQUIRED,
ACCOUNT_LOCKED, FORBIDDEN, NOT_FOUND, ACTIVE_HOLD_EXISTS, SEAT_UNAVAILABLE,
BOOKING_CLOSED, BOOKING_EXPIRED, BOOKING_NOT_CANCELLABLE, SCHEDULE_CANCELLED,
PAYMENT_ALREADY_SUCCEEDED, PAYMENT_PROVIDER_UNAVAILABLE,
IDEMPOTENCY_KEY_REUSED, IDEMPOTENCY_IN_PROGRESS, RATE_LIMITED,
INTERNAL_ERROR, DATABASE_UNAVAILABLE, CRON_UNAUTHORIZED.

Screens: search, trip detail, seat map, passenger form, review, hold/payment,
booking detail, ticket, cancellation, login, register, reset, staff catalog,
staff schedules, flagged payments, reports, PNR lookup.

For each applicable pair, specify: where the message appears, the exact copy,
the recovery action, and whether the user's input is preserved.
Rules:
- Never surface a raw code, stack trace, or request ID alone.
- Rate limiting states the wait time.
- Ambiguous provider failures never say "payment failed" when the truth is
  unknown; use the confirming state.
- Errors never blame the user.
- Every 409 has an in-place recovery path, not just a message.

Deliver the matrix as a table, then list the states that still have no design.
```

**Done when:** every 409 and 429 has a recovery action, and no screen leaks internals.

---

## 18. Step 16 — Design QA and handoff

**Goal:** A handoff a developer can build without guessing.
**Grounding:** `TESTING.md`, `MASTER-TASK-BOARD.md` evidence rules.

```text
Consolidate the design into a handoff pack.

Include:
1. Screen inventory: every screen, its route from the approved tree, the UF it
   serves, and the FR it satisfies. Flag any screen without a trace.
2. Component inventory with final states and token references, and a list of
   components that were designed but are not needed.
3. Token export as a single table: colour, type, spacing, radius, elevation,
   motion. Note which values are semantic and which are primitives.
4. Redlines for responsive breakpoints: 320, 375, 768, 1024, 1440.
5. Copy deck: every string, grouped by screen, with the no-refund wording
   verbatim. Check that "refund" appears only in negations.
6. Accessibility checklist per screen, with the failures still open.
7. Open questions list: anything the docs do not decide. Do not fill gaps with
   invented behaviour.

Then run a self-critique: name three things in the design that are generic
defaults rather than choices made for this brief, and revise them.

Finally, list what a developer must not infer: undecided behaviours,
unapproved features, and deferred items.
```

**Done when:** every screen traces to a UF/FR, the token and copy decks are complete, and open questions are listed rather than guessed.

---

## 19. Appendix A — Canonical values to design against

| Item | Value |
|---|---|
| Currency display | `৳1,200.00` (BDT, two decimals) |
| Passengers per booking | 1–4 |
| Passenger age | 1–120 integer |
| Gender values | `male`, `female`, `other` |
| Hold | 10 minutes + 2 minutes grace, capped at boarding departure |
| Active holds per user | 1 |
| Booking cutoff | 5 minutes before boarding-station departure |
| PNR | 10 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` |
| Booking statuses | `pending_payment`, `confirmed`, `cancelled`, `expired` |
| Payment statuses | `initiated`, `pending`, `succeeded`, `failed`, `cancelled`, `flagged` |
| Allocation statuses | `held`, `confirmed`, `released`, `expired` |
| Schedule statuses | `scheduled`, `cancelled`, `completed` |
| Roles | `passenger`, `train_operator`, `admin` |
| Audit reason | 10–500 characters, required before staff PII |
| Payment polling | every 2 seconds, up to 60 seconds |
| Reports default range | last 7 days |

## 20. Appendix B — Copy rules

- Never say "refund" except to deny it. Prefer "fare is forfeited" and "no money will be returned".
- "Held" means the 10-minute window. "Confirming" means the post-payment wait.
- Amounts always carry BDT and two decimals.
- One action, one name, end to end: the button that says "Cancel and forfeit fare" produces a result that says the fare was forfeited.
- Errors state what happened and what to do next. No apologies, no blame.
- Empty screens offer the next action.

## 21. Appendix C — Out of scope (do not design)

| Item | Reason |
|---|---|
| Refunds, refund status, refund timeline | `D-05`; no refunds exist |
| PDF ticket, QR code | `D-25` deferred |
| MFA for staff | `D-19` deferred |
| Waitlist, quotas, seat classes, fare classes | Not in the PRD |
| Bengali localisation | Deferred; English-first |
| Loyalty, discounts, promo codes, service fees | Not in scope |
| In-app chat, SMS notifications | Email-only |
| Route versioning UI | Unresolved; do not invent |
| Payment-session reuse UI | Unresolved in `ARCHITECTURE-REVIEW.md` §8.2 |

## 22. Appendix D — Traceability

| Step | Screens | Flows | Primary docs |
|---|---|---|---|
| 01 | Foundations | — | `PRD.md`, `USER-FLOWS.md` §16–17 |
| 02 | Shells | all | `PROJECT_REFERENCE.md`, `USER-FLOWS.md` §2A |
| 03 | Components | all | `USER-FLOWS.md` §16–17, `API-ERRORS.md` |
| 04 | Search | UF-03 | `USER-FLOWS.md` §5 |
| 05 | Trip detail, seat map | UF-04 | §6, `BUSINESS-RULES.md` §5 |
| 06 | Passenger form, review | UF-05 | §7 |
| 07 | Hold, payment | UF-06 | §8 |
| 08 | Bookings, ticket | UF-07 | §9 |
| 09 | Cancellation | UF-08 | §10 |
| 10 | Auth | UF-01, UF-02 | §3–4, `SECURITY.md` |
| 11 | Catalog, schedules | UF-09 | §11 |
| 12 | Schedule cancel, flagged payments | UF-10, UF-11 | §12–13 |
| 13 | Reports, PNR lookup, audit | UF-12, UF-13 | §14–15 |
| 14 | A11y pass | all | §17, `TESTING.md` |
| 15 | Error matrix | all | `API-ERRORS.md` |
| 16 | Handoff | all | `MASTER-TASK-BOARD.md` |
