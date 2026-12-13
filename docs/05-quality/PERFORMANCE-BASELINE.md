# Performance Baseline

> **Related:** [Testing](TESTING.md) · [Security audit](SECURITY-TODO.md) · [API](../04-api/API.md) · [PRD](../00-governance/PRD.md)

Prototype evidence, not an approved product decision. Re-run this probe after every performance-relevant change and compare the medians with the previous run.

## Run it

```bash
cd apps/api && node scripts/perf-probe.mjs --runs=10
```

Requires the API on `:5000`, the web app on `:3000`, and `apps/api/.env` (`MONGODB_URI`, `API_INTERNAL_SECRET`). The probe signs up one throwaway admin and one throwaway passenger through Better Auth, derives actor tokens, runs only `GET` requests, and deletes both accounts (and their sessions) in a `finally` block. It prints `leftover probe users = 0` when the cleanup worked.

It reports, per surface: median, p95, min, max, HTTP status, wire size (API) or HTML size (web), and brotli savings.

## Reading the numbers

- **Every application query is still a `COLLSCAN`** — `bookings`, `payments`, `trains`, and `chats` have no indexes yet, so cost is dominated by round trips, not scans. The Atlas M0 round trip swings between **42 ms and 105 ms** during a session, so an endpoint that runs N sequential queries cannot beat N × RTT, and the same endpoint can look twice as slow minutes later.
- **Compare deltas between runs, not absolute values.** Keep both servers running, use the same machine, and read the medians.
- **`next dev` inflates every web number.** It is still useful for A/B comparisons because both sides pay the same overhead.
- **p95 over 10 samples is effectively the max**, so one GC pause or Atlas spike shows up there. Use it as a ceiling, not a typical value.
- Cold `/trains` reads are one database round trip; warm reads are served from the in-process TTL cache and never touch MongoDB.

## Baseline — 2026-12-13 (10 runs per row)

| Surface | median | p95 | Notes |
|---|---|---|---|
| Mongo ping | 43 ms | 48 ms | Atlas M0 RTT; swings to ~100 ms |
| `GET /trains` (warm cache) | 5 ms | 84 ms | 1153 B on the wire (brotli) |
| `GET /trains` (cold key) | ~100 ms | 103 ms | one DB read; 56-105 ms by RTT |
| `GET /trains?origin=…&destination=…` | 5 ms | 65 ms | shared 30 s cache |
| `GET /trains/{id}` (warm) | 2 ms | 68 ms | 490 B |
| `GET /bookings` (passenger) | 44 ms | 61 ms | one `$facet` aggregation, 1 RTT |
| `GET /bookings/all` (admin) | 49 ms | 59 ms | same helper |
| `GET /stats/overview` (admin) | 59 ms | 72 ms | one aggregation |
| `GET /admin/users` (admin) | 50 ms | 67 ms | 1 RTT + brotli |
| `GET /payments` (admin) | 53 ms | 481 ms | 1 RTT; p95 is an Atlas spike |
| `GET /api/auth/get-session` (cookie cache) | 43 ms | 51 ms | HMAC verify of the signed cookie |
| `GET /api/auth/get-session` (DB path) | 146 ms | 282 ms | session + user read from Mongo |
| `/search` (guest, route + date) | 304 ms | 464 ms | target: p95 ≤ 500 ms (`NFR-PERF-01`) |
| `/dashboard/passenger` | 268 ms | 443 ms | |
| `/dashboard/passenger/bookings` | 519 ms | 4266 ms | p95 is dev-mode noise; rerun before acting |
| `/dashboard/admin` | 437 ms | 851 ms | 3 data reads per render |
| `/dashboard/admin/bookings` | 445 ms | 822 ms | |
| `/dashboard/admin/users` | 232 ms | 433 ms | |
| `/dashboard/admin/trains` | 288 ms | 427 ms | 178 KB HTML |

Compression, measured on the same run:

| Response | identity | brotli |
|---|---|---|
| `GET /trains` | 9537 B | 1153 B (12.1%) |
| `GET /bookings/all?pageSize=5` | 4322 B | 1265 B (29.3%) |

## Slice history (earlier measurements on the same machine)

| Slice | Before | After |
|---|---|---|
| `session.cookieCache` (session served from a signed cookie) | `get-session` 181 ms | 32 ms |
| Session memoization (`React.cache`) | `/dashboard/admin` 396 ms | 278 ms |
| 30 s public train cache | `/trains` 55-87 ms | 6-10 ms warm |
| Brotli/gzip compression | 9537 B | 1153 B, no measurable latency change |
| `$facet` pagination in `booking.service.ts` | `/bookings*` 119-124 ms (2 RTT) | 44-49 ms (1 RTT) |

## Next candidates, in measured order

1. Indexes on `bookings` (`userId` + `createdAt`), `payments` (`tranId`), `trains` (`trainNumber`, `departureTime`), `chats` — removes the COLLSCAN now that data is growing. One caveat for `/bookings*`: a `$sort` inside `$facet` cannot be served by an index, so once `bookings` is large the page sort should move out of the facet (index-backed `find` + a separate `countDocuments`, or a covering `$match`-only facet) and be re-measured.
2. Fewer sequential reads in `/dashboard/*`: the stats aggregation, bookings page, and trains page each pay their own round trips.
3. Trim the `/dashboard/admin/trains` payload (178 KB HTML) — the list sends coach templates the table does not render.
