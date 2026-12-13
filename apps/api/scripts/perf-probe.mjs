/**
 * Repeatable performance probe — run this after every change.
 *
 *   cd apps/api && node scripts/perf-probe.mjs [--runs=10]
 *
 * Requires the API on :5000 and the web app on :3000, plus the API `.env`
 * (`MONGODB_URI`, `API_INTERNAL_SECRET`). It creates two throwaway Better Auth
 * users (admin + passenger), measures, and deletes them again.
 *
 * What it reports, per endpoint/page: median and p95 wall time, HTTP status,
 * wire size (API) / HTML size (web), and brotli savings. Every web page is
 * warmed once before measuring so Next dev compilation is not in the numbers.
 *
 * Reading the numbers: local dev against Atlas M0 costs ~50 ms per database
 * round trip, so an endpoint that does two sequential queries cannot get below
 * ~100 ms however fast the code is. `next dev` also inflates every web value.
 * Compare deltas between runs, not absolute values, and keep the same machine
 * and both servers running for a fair comparison.
 */
import fs from "node:fs";
import http from "node:http";
import { createHmac } from "node:crypto";
import { MongoClient } from "mongodb";

const runsArg = process.argv.find((arg) => arg.startsWith("--runs="));
const RUNS = Math.max(3, Number(runsArg?.split("=")[1] ?? 8));

const API_HOST = "localhost";
const API_PORT = Number(process.env.PORT ?? 5000);
const WEB = process.env.WEB_URL ?? "http://localhost:3000";

const env = fs.readFileSync(new URL("../.env", import.meta.url), "utf8");
const readEnv = (name) => {
  const line = env.split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  if (!line) throw new Error(`${name} is missing from apps/api/.env`);
  return line
    .slice(name.length + 1)
    .trim()
    .replace(/^["']|["']$/g, "");
};

const SECRET = readEnv("API_INTERNAL_SECRET");

const mintActor = (role, userId) => {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      email: `${role}-perf@example.test`,
      role,
      aud: "rtbs-api",
      exp: Math.floor(Date.now() / 1000) + 900,
    }),
  ).toString("base64url");

  return (
    payload +
    "." +
    createHmac("sha256", SECRET).update(payload).digest("base64url")
  );
};

const apiGet = (path, headers = {}) =>
  new Promise((resolve, reject) => {
    const started = performance.now();
    const request = http.request(
      {
        host: API_HOST,
        port: API_PORT,
        path: `/api/v1${path}`,
        headers,
        method: "GET",
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const body = Buffer.concat(chunks);
          resolve({
            ms: performance.now() - started,
            status: res.statusCode,
            wire: body.length,
            body,
          });
        });
      },
    );

    request.on("error", reject);
    request.end();
  });

const summarize = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p) =>
    sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];

  return {
    min: Math.round(sorted[0]),
    median: Math.round(at(0.5)),
    p95: Math.round(at(0.95)),
    max: Math.round(sorted[sorted.length - 1]),
  };
};

const pad = (value, width) => String(value).padStart(width);

const printRow = (label, times, status, size, extra = "") => {
  const s = summarize(times);
  console.log(
    `${label.padEnd(42)} med ${pad(s.median, 4)} ms   p95 ${pad(s.p95, 4)} ms   (min ${pad(s.min, 3)} / max ${pad(s.max, 3)})  http=${status}  ${pad(size, 6)} B ${extra}`,
  );
};

const measureApi = async (label, path, headers = {}, runs = RUNS) => {
  const times = [];
  let status = 0;
  let wire = 0;

  for (let i = 0; i < runs; i++) {
    const result = await apiGet(path, { ...headers, "accept-encoding": "br" });
    times.push(result.ms);
    status = result.status;
    wire = result.wire;
  }

  printRow(label, times, status, wire);
};

const measureWeb = async (label, path, headers = {}, runs = RUNS) => {
  // Warm once so Next dev compilation and the first DB connect stay out.
  const warm = await fetch(WEB + path, { headers, redirect: "manual" });
  const warmBody = await warm.text();

  const times = [];
  for (let i = 0; i < runs; i++) {
    const started = performance.now();
    const res = await fetch(WEB + path, { headers, redirect: "manual" });
    await res.text();
    times.push(performance.now() - started);
  }

  const failed =
    /could not be loaded|API could not be reached|Something went wrong/i.test(
      warmBody,
    );

  printRow(
    label,
    times,
    warm.status,
    Buffer.byteLength(warmBody),
    failed ? "errorText!" : "",
  );
};

const signUp = async (email, name) => {
  const res = await fetch(`${WEB}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: WEB },
    body: JSON.stringify({ email, password: "ProbePassw0rd!123", name }),
  });
  const jar = res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .filter((cookie) => !cookie.endsWith("="));
  await res.text();

  if (jar.length === 0) throw new Error(`sign-up failed for ${email}`);

  return jar;
};

/** Forces a fresh `session_data` cookie so it carries the role set in Mongo. */
const refreshSessionCookie = async (jar) => {
  const tokenOnly = jar.filter(
    (cookie) => !cookie.startsWith("better-auth.session_data"),
  );
  const res = await fetch(`${WEB}/api/auth/get-session`, {
    headers: { cookie: tokenOnly.join("; ") },
  });
  const fresh = res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .filter((cookie) => cookie.startsWith("better-auth.session_data"));
  await res.text();

  return [...tokenOnly, ...fresh].join("; ");
};

const client = new MongoClient(readEnv("MONGODB_URI"), {
  serverSelectionTimeoutMS: 10000,
});
await client.connect();
const db = client.db("railway-tickets-db");

const stamp = Date.now();
const emails = {
  admin: `perf-admin-${stamp}@example.test`,
  passenger: `perf-passenger-${stamp}@example.test`,
};

try {
  console.log(
    `perf-probe  ${new Date().toISOString()}  node ${process.version}  runs=${RUNS}\n`,
  );

  console.log("=== Mongo round trip ===");
  const pings = [];
  for (let i = 0; i < 5; i++) {
    const started = performance.now();
    await db.command({ ping: 1 });
    pings.push(performance.now() - started);
  }
  const ping = summarize(pings);
  console.log(
    `ping                                      med ${pad(ping.median, 4)} ms   p95 ${pad(ping.p95, 4)} ms   (min ${pad(ping.min, 3)} / max ${pad(ping.max, 3)})`,
  );

  const adminJar = await signUp(emails.admin, "Perf Admin");
  const passengerJar = await signUp(emails.passenger, "Perf Passenger");

  await db
    .collection("user")
    .updateOne({ email: emails.admin }, { $set: { role: "admin" } });

  const admin = await db.collection("user").findOne({ email: emails.admin });
  const passenger = await db
    .collection("user")
    .findOne({ email: emails.passenger });

  const adminActor = mintActor("admin", admin._id.toString());
  const passengerActor = mintActor("passenger", passenger._id.toString());

  const adminApi = { "x-rtbs-actor": adminActor };
  const passengerApi = { "x-rtbs-actor": passengerActor };

  console.log("\n=== API (brotli accepted, raw HTTP, warm) ===");
  await measureApi("GET /trains (public list)", "/trains");
  await measureApi(
    "GET /trains?origin=Dhaka&destination=Chattogram",
    "/trains?origin=Dhaka&destination=Chattogram",
  );

  const listBody = await apiGet("/trains", { "accept-encoding": "identity" });
  const trainId = JSON.parse(listBody.body.toString("utf8")).data[0]?.id;

  if (trainId) await measureApi("GET /trains/{id}", `/trains/${trainId}`);

  await measureApi(
    "GET /bookings?page=1&pageSize=5 (passenger)",
    "/bookings?page=1&pageSize=5",
    passengerApi,
  );
  await measureApi(
    "GET /bookings/all?page=1&pageSize=5 (admin)",
    "/bookings/all?page=1&pageSize=5",
    adminApi,
  );
  await measureApi("GET /stats/overview (admin)", "/stats/overview", adminApi);
  await measureApi(
    "GET /admin/users?page=1&pageSize=5 (admin)",
    "/admin/users?page=1&pageSize=5",
    adminApi,
  );
  await measureApi("GET /payments (admin)", "/payments", adminApi);

  console.log("\n=== train cache: cold key vs warm key ===");
  // Each unique service date is a cache miss, so a handful of fresh dates
  // estimates the database-priced read; the last one is then measured warm.
  // Atlas M0 jitter is real (ping p95 can double), so read the median.
  const dateFor = (offset) =>
    new Date(Date.UTC(2031, 0, 1 + ((stamp + offset) % 360)))
      .toISOString()
      .slice(0, 10);
  const coldTimes = [];

  for (let i = 0; i < 5; i++) {
    const cold = await apiGet(`/trains?date=${dateFor(i)}`, {
      "accept-encoding": "br",
    });
    coldTimes.push(cold.ms);
  }

  const cold = summarize(coldTimes);
  console.log(
    `GET /trains?date=… (cold keys, DB)           med ${pad(cold.median, 4)} ms   p95 ${pad(cold.p95, 4)} ms   (min ${pad(cold.min, 3)} / max ${pad(cold.max, 3)})`,
  );
  await measureApi(
    "GET /trains?date=… (same key, warm)",
    `/trains?date=${dateFor(4)}`,
  );

  console.log("\n=== compression on the wire ===");
  for (const [label, path, headers] of [
    ["/trains", "/trains", {}],
    ["/bookings/all?pageSize=5", "/bookings/all?page=1&pageSize=5", adminApi],
  ]) {
    const plain = await apiGet(path, {
      ...headers,
      "accept-encoding": "identity",
    });
    const br = await apiGet(path, { ...headers, "accept-encoding": "br" });
    const percentage = ((br.wire / plain.wire) * 100).toFixed(1);
    console.log(
      `${label.padEnd(32)} ${pad(plain.wire, 6)} B -> ${pad(br.wire, 6)} B  (${percentage}%)`,
    );
  }

  const adminCookie = await refreshSessionCookie(adminJar);
  const passengerCookie = passengerJar.join("; ");
  const tokenOnly = adminJar.filter(
    (cookie) => !cookie.startsWith("better-auth.session_data"),
  );

  console.log("\n=== session resolution ===");
  await measureWeb("get-session (cookie cache)", "/api/auth/get-session", {
    cookie: adminCookie,
  });
  await measureWeb(
    "get-session (DB path, no session_data)",
    "/api/auth/get-session",
    { cookie: tokenOnly.join("; ") },
  );

  console.log("\n=== web pages (`next dev` inflates these) ===");
  await measureWeb(
    "guest /search (Dhaka-Chattogram)",
    "/search?from=DHK&to=CTG&passengers=1&date=2031-03-15",
  );
  await measureWeb("passenger /dashboard/passenger", "/dashboard/passenger", {
    cookie: passengerCookie,
  });
  await measureWeb(
    "passenger /dashboard/passenger/bookings",
    "/dashboard/passenger/bookings",
    { cookie: passengerCookie },
  );
  await measureWeb("admin /dashboard/admin", "/dashboard/admin", {
    cookie: adminCookie,
  });
  await measureWeb(
    "admin /dashboard/admin/bookings",
    "/dashboard/admin/bookings",
    { cookie: adminCookie },
  );
  await measureWeb("admin /dashboard/admin/users", "/dashboard/admin/users", {
    cookie: adminCookie,
  });
  await measureWeb("admin /dashboard/admin/trains", "/dashboard/admin/trains", {
    cookie: adminCookie,
  });

  console.log(
    "\nNFR target: search p95 <= 500 ms (PRD NFR-PERF-01). Compare these rows with the previous run.",
  );
} finally {
  let leftover = 0;

  for (const email of Object.values(emails)) {
    const user = await db.collection("user").findOne({ email });

    if (user) {
      await db
        .collection("account")
        .deleteMany({ userId: user._id.toString() });
      await db
        .collection("session")
        .deleteMany({ userId: user._id.toString() });
      await db.collection("user").deleteOne({ _id: user._id });
    }
  }

  leftover = await db
    .collection("user")
    .countDocuments({ email: { $regex: /^perf-(admin|passenger)-/ } });

  console.log(`\ncleanup: leftover probe users = ${leftover}`);
  await client.close();
}
