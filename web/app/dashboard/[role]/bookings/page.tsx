import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import {
  ArrowRight,
  CalendarDays,
  Clock,
  RefreshCw,
  Ticket,
  TrainFront,
  Users,
} from "lucide-react"

import { Pagination } from "@/components/dashboard/pagination"
import { ApiError } from "@/lib/api-client"
import { auth } from "@/lib/auth"
import {
  listAllBookings,
  listMyBookings,
  type Booking,
  type PageMeta,
} from "@/lib/bookings-api"
import { dashboardPath, roleFromSegment } from "@/lib/roles"
import {
  bdt,
  durationLabel,
  formatDhakaClock,
  formatDhakaDateTime,
  formatJourneyDate,
  passengersLabel,
} from "@/lib/trip"

export const metadata: Metadata = {
  title: { absolute: "Bookings · RTBS Operations" },
}

const statusLabels: Record<string, string> = {
  pending_payment: "Unpaid",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  expired: "Expired",
}

const statusStyles: Record<string, string> = {
  pending_payment: "bg-saffron-500/15 text-forest-900",
  confirmed: "bg-forest-800/10 text-forest-800",
  cancelled: "bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-200",
  expired: "bg-paper-dim text-ink-muted",
}

const genderLabels = {
  male: "Male",
  female: "Female",
  other: "Other",
} as const

const primaryLinkClass =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-forest-800 px-4 text-[13.5px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const cardActionClass =
  "inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg px-3 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

function statusKey(booking: Booking): string {
  return booking.status === "pending_payment" && booking.paymentExpired
    ? "expired"
    : booking.status
}

function paymentNote(booking: Booking, status: string): string {
  if (status === "confirmed") {
    return "Payment is complete. Show your PNR when travelling."
  }

  if (status === "cancelled") {
    return "This booking was cancelled. No refund is issued."
  }

  if (status === "expired") {
    return "The payment window closed before this booking was paid."
  }

  const deadline = booking.paymentGraceUntil ?? booking.holdExpiresAt
  const formatted = deadline ? formatDhakaDateTime(deadline) : null

  return formatted
    ? `Seats held until ${formatted}.`
    : "Complete payment to confirm this booking."
}

function BookingCard({ booking }: { booking: Booking }) {
  const status = statusKey(booking)
  const payable =
    booking.status === "pending_payment" && !booking.paymentExpired
  const departureClock = formatDhakaClock(booking.journey.departureAt)
  const arrivalClock = formatDhakaClock(booking.journey.arrivalAt)
  const duration =
    departureClock && arrivalClock
      ? durationLabel(departureClock, arrivalClock)
      : null

  return (
    <article className="overflow-hidden rounded-xl border border-forest-900/12 bg-paper">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-forest-900/10 px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="shrink-0 font-mono text-[11.5px] font-semibold tracking-[0.12em] text-forest-700">
            {booking.train.number}
          </span>
          <h2 className="min-w-0 font-heading text-[17px] leading-tight font-semibold [overflow-wrap:anywhere] text-forest-900">
            {booking.train.name}
          </h2>
        </div>

        <span
          className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold tracking-[0.1em] uppercase ${statusStyles[status] ?? statusStyles.expired}`}
        >
          {statusLabels[status] ?? status}
        </span>
      </div>

      <div className="grid gap-4 px-4 py-3.5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,0.9fr)] lg:gap-6">
        <div className="min-w-0">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3">
            <div className="min-w-0">
              <p className="font-heading text-[20px] leading-none font-semibold text-forest-900 tabular-nums">
                {departureClock ?? "—"}
              </p>
              <p className="mt-1 text-[12.5px] font-medium [overflow-wrap:anywhere] text-ink">
                {booking.journey.fromStation}
              </p>
            </div>

            <div className="flex flex-col items-center gap-1 pt-0.5">
              {duration ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-[0.06em] whitespace-nowrap text-ink-muted uppercase">
                  <Clock className="size-3" aria-hidden="true" />
                  {duration}
                </span>
              ) : null}
              <span
                aria-hidden="true"
                className="flex items-center gap-1 text-forest-700"
              >
                <span className="h-px w-4 bg-forest-700/40" />
                <ArrowRight className="size-3.5" strokeWidth={2.4} />
                <span className="h-px w-4 bg-forest-700/40" />
              </span>
            </div>

            <div className="min-w-0 text-right">
              <p className="font-heading text-[20px] leading-none font-semibold text-forest-900 tabular-nums">
                {arrivalClock ?? "—"}
              </p>
              <p className="mt-1 text-[12.5px] font-medium [overflow-wrap:anywhere] text-ink">
                {booking.journey.toStation}
              </p>
            </div>
          </div>

          <dl className="mt-3.5 grid gap-x-6 gap-y-2.5 border-t border-forest-900/10 pt-3 sm:grid-cols-3">
            <div>
              <dt className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                <CalendarDays className="size-3" aria-hidden="true" />
                Journey date
              </dt>
              <dd className="mt-0.5 text-[12.5px] font-medium text-forest-900">
                {booking.journey.serviceDate
                  ? formatJourneyDate(booking.journey.serviceDate)
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                PNR
              </dt>
              <dd className="mt-0.5 font-mono text-[12.5px] font-semibold tracking-[0.08em] text-forest-900">
                {booking.pnr || "—"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                <Users className="size-3" aria-hidden="true" />
                Booked
              </dt>
              <dd className="mt-0.5 text-[12.5px] font-medium text-forest-900">
                {booking.createdAt
                  ? (formatDhakaDateTime(booking.createdAt) ?? "—")
                  : "—"}
              </dd>
            </div>
          </dl>

          <div className="mt-3.5">
            <h3 className="text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
              {passengersLabel(booking.passengerCount)}
            </h3>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {booking.passengers.map((passenger, index) => (
                <li
                  key={passenger.passengerId || index}
                  className="rounded-md border border-forest-900/12 bg-paper-dim/30 px-2.5 py-1 text-[12px] leading-snug"
                >
                  <span className="font-semibold text-forest-900">
                    {passenger.name}
                  </span>
                  <span className="text-ink-muted">
                    {" "}
                    · {passenger.age} {passenger.age === 1 ? "year" : "years"} ·{" "}
                    {genderLabels[passenger.gender]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="rounded-lg border border-forest-900/12 bg-paper-dim/40 p-3.5">
          <h3 className="text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
            Fare
          </h3>

          <dl className="mt-2 space-y-1.5 text-[12.5px]">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-muted">Fare per passenger</dt>
              <dd className="font-medium text-forest-900 tabular-nums">
                {bdt(booking.farePerPassengerMinor)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-muted">
                {passengersLabel(booking.passengerCount)}
              </dt>
              <dd className="font-medium text-forest-900 tabular-nums">
                × {booking.passengerCount}
              </dd>
            </div>
          </dl>

          <div className="mt-2.5 flex items-baseline justify-between gap-4 border-t border-forest-900/12 pt-2.5">
            <p className="text-[12.5px] font-semibold text-forest-900">Total</p>
            <p className="font-heading text-[18px] font-semibold text-forest-900 tabular-nums">
              {bdt(booking.totalMinor)}
            </p>
          </div>

          <p className="mt-2.5 text-[11.5px] leading-[1.5] text-ink-muted">
            {paymentNote(booking, status)}
          </p>

          <Link
            href={`/payment/${booking.id}`}
            className={`mt-3 ${cardActionClass} ${
              payable
                ? "bg-forest-800 text-paper hover:bg-forest-700 focus-visible:ring-forest-700"
                : "border border-forest-900/20 text-forest-900 hover:bg-forest-900/5 focus-visible:ring-forest-600"
            }`}
          >
            {payable ? "Continue to payment" : "View booking details"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </article>
  )
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Your bookings could not be loaded right now."
}

const headCellClass =
  "px-4 py-2.5 text-[10.5px] font-semibold tracking-[0.08em] whitespace-nowrap uppercase"

const emptyPageMeta: PageMeta = {
  page: 1,
  pageSize: 5,
  total: 0,
  totalPages: 1,
}

/** Reads `?page=` from the URL; anything invalid falls back to page 1. */
function readPage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value
  const parsed = raw && /^\d+$/.test(raw) ? Number(raw) : 1

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1
}

async function StaffBookings({
  role,
  page,
}: {
  role: "admin" | "train_operator"
  page: number
}) {
  const base = dashboardPath(role)
  const isAdmin = role === "admin"

  let bookings: Booking[] = []
  let meta = emptyPageMeta
  let loadError: string | null = null

  try {
    const result = await listAllBookings(page)
    bookings = result.items
    meta = result.meta
  } catch (error) {
    loadError =
      error instanceof ApiError
        ? error.message
        : "The bookings could not be loaded right now."
  }

  // A stale page number (for example after rows are removed) lands on the
  // last real page instead of an empty table.
  if (!loadError && meta.total > 0 && page > meta.totalPages) {
    redirect(`${base}/bookings?page=${meta.totalPages}`)
  }

  return (
    <div>
      <header className="max-w-2xl">
        <p className="text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          {isAdmin ? "Admin console" : "Operator console"}
        </p>
        <h1 className="mt-2 font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
          Bookings
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6] text-ink-muted">
          {isAdmin
            ? "Every booking on the platform, newest first, across all trains and passengers."
            : "Every booking on the trains tied to your operator account, newest first."}
        </p>
      </header>

      {loadError ? (
        <div
          role="alert"
          className="mt-8 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4 dark:border-red-400/30 dark:bg-red-950/40"
        >
          <p className="text-[14px] text-red-800 dark:text-red-200">
            {loadError}
          </p>
          <Link
            href={`${base}/bookings`}
            className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-red-800 underline decoration-red-700/40 underline-offset-2 hover:text-red-900 focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 focus-visible:ring-offset-red-50 focus-visible:outline-none dark:text-red-200 dark:decoration-red-300/40 dark:hover:text-red-100 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-red-950"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Try again
          </Link>
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-forest-900/20 bg-paper/60 px-5 py-12 text-center">
          <Ticket
            className="mx-auto size-6 text-forest-700"
            aria-hidden="true"
          />
          <p className="mt-3 text-[14.5px] font-semibold text-forest-900">
            No bookings yet
          </p>
          <p className="mx-auto mt-1 max-w-md text-[13.5px] leading-[1.55] text-ink-muted">
            {isAdmin
              ? "Passenger bookings will appear here as soon as they are created."
              : "Bookings will appear here once passengers book a train you operate."}
          </p>
          <Link href={`${base}/trains`} className={`mt-5 ${primaryLinkClass}`}>
            <TrainFront className="size-4" aria-hidden="true" />
            View trains
          </Link>
        </div>
      ) : (
        <section aria-labelledby="staff-bookings-heading" className="mt-7">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2
              id="staff-bookings-heading"
              className="font-heading text-[18px] font-semibold text-forest-900"
            >
              All bookings
            </h2>
            <p className="text-[13px] font-medium text-ink-muted">
              {meta.total} {meta.total === 1 ? "booking" : "bookings"}
            </p>
          </div>

          <div className="mt-3 overflow-x-auto rounded-xl border border-forest-900/12 bg-paper">
            <table className="w-full min-w-[940px] text-left">
              <thead>
                <tr className="border-b border-forest-900/10 bg-paper-dim/50 text-ink-muted">
                  <th scope="col" className={headCellClass}>
                    PNR
                  </th>
                  <th scope="col" className={headCellClass}>
                    Train
                  </th>
                  <th scope="col" className={headCellClass}>
                    Journey
                  </th>
                  <th scope="col" className={headCellClass}>
                    Passengers
                  </th>
                  <th scope="col" className={headCellClass}>
                    Status
                  </th>
                  <th scope="col" className={`${headCellClass} text-right`}>
                    Total
                  </th>
                  <th scope="col" className={headCellClass}>
                    Booked
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-forest-900/10">
                {bookings.map((booking) => {
                  const status = statusKey(booking)

                  return (
                    <tr key={booking.id || booking.pnr} className="align-top">
                      <td className="px-4 py-3">
                        <span className="font-mono text-[12.5px] font-semibold tracking-[0.08em] text-forest-900">
                          {booking.pnr || "—"}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <p className="text-[12.5px] font-semibold text-forest-900">
                          {booking.train.name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11.5px] tracking-[0.06em] text-ink-muted">
                          {booking.train.number}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <p className="text-[12.5px] font-medium text-forest-900">
                          {booking.journey.serviceDate
                            ? formatJourneyDate(booking.journey.serviceDate)
                            : "—"}
                        </p>
                        <p className="mt-0.5 text-[12px] whitespace-nowrap text-ink-muted">
                          {booking.journey.fromStation} →{" "}
                          {booking.journey.toStation}
                        </p>
                        <p className="mt-0.5 text-[12px] whitespace-nowrap text-ink-muted tabular-nums">
                          {formatDhakaClock(booking.journey.departureAt) ?? "—"}
                          {"–"}
                          {formatDhakaClock(booking.journey.arrivalAt) ?? "—"}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <p className="text-[12.5px] font-semibold text-forest-900">
                          {passengersLabel(booking.passengerCount)}
                        </p>
                        <ul className="mt-1 space-y-0.5 text-[12px] text-ink-muted">
                          {booking.passengers.map((passenger, index) => (
                            <li
                              key={passenger.passengerId || index}
                              className="whitespace-nowrap"
                            >
                              {passenger.name} · {passenger.age} ·{" "}
                              {genderLabels[passenger.gender]}
                            </li>
                          ))}
                        </ul>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-1 text-[10.5px] font-semibold tracking-[0.1em] uppercase ${
                            statusStyles[status] ?? statusStyles.expired
                          }`}
                        >
                          {statusLabels[status] ?? status}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <p className="font-heading text-[15px] font-semibold text-forest-900 tabular-nums">
                          {bdt(booking.totalMinor)}
                        </p>
                        <p className="mt-0.5 text-[11.5px] whitespace-nowrap text-ink-muted tabular-nums">
                          {bdt(booking.farePerPassengerMinor)} ×{" "}
                          {booking.passengerCount}
                        </p>
                      </td>

                      <td className="px-4 py-3 text-[12px] whitespace-nowrap text-ink-muted">
                        {booking.createdAt
                          ? (formatDhakaDateTime(booking.createdAt) ?? "—")
                          : "—"}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            basePath={`${base}/bookings`}
            page={meta.page}
            totalPages={meta.totalPages}
            label="All bookings"
          />
        </section>
      )}
    </div>
  )
}

export default async function BookingsPage({
  params,
  searchParams,
}: PageProps<"/dashboard/[role]/bookings">) {
  const { role: segment } = await params
  const { page: pageParam } = await searchParams
  const page = readPage(pageParam)
  const role = roleFromSegment(segment)

  if (!role) notFound()

  // Staff consoles list every booking they are allowed to see; passengers get
  // their own booking history below.
  if (role !== "passenger") {
    return <StaffBookings role={role} page={page} />
  }

  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) notFound()

  let bookings: Booking[] = []
  let meta = emptyPageMeta
  let loadError: string | null = null

  try {
    const result = await listMyBookings(page)
    bookings = result.items
    meta = result.meta
  } catch (error) {
    loadError = errorMessage(error)
  }

  if (!loadError && meta.total > 0 && page > meta.totalPages) {
    redirect(`/dashboard/passenger/bookings?page=${meta.totalPages}`)
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <header className="max-w-2xl">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
            Passenger console
          </p>
          <h1 className="mt-2 font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
            My bookings
          </h1>
          <p className="mt-3 text-[15px] leading-[1.6] text-ink-muted">
            Every booking made with this account, newest first. Unpaid bookings
            stay here until the payment window closes.
          </p>
        </header>

        <Link href="/search" className={primaryLinkClass}>
          Search trains
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="mt-8 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4 dark:border-red-400/30 dark:bg-red-950/40"
        >
          <p className="text-[14px] text-red-800 dark:text-red-200">
            {loadError}
          </p>
          <Link
            href="/dashboard/passenger/bookings"
            className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-red-800 underline decoration-red-700/40 underline-offset-2 hover:text-red-900 focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 focus-visible:ring-offset-red-50 focus-visible:outline-none dark:text-red-200 dark:decoration-red-300/40 dark:hover:text-red-100 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-red-950"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Try again
          </Link>
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-forest-900/20 bg-paper/60 px-5 py-12 text-center">
          <Ticket
            className="mx-auto size-6 text-forest-700"
            aria-hidden="true"
          />
          <p className="mt-3 text-[14.5px] font-semibold text-forest-900">
            You have not booked a trip yet.
          </p>
          <p className="mx-auto mt-1 max-w-md text-[13.5px] leading-[1.55] text-ink-muted">
            Search a route, pick a departure, and your bookings will appear here
            with their PNR, passengers, fare, and payment status.
          </p>
          <Link href="/search" className={`mt-5 ${primaryLinkClass}`}>
            <TrainFront className="size-4" aria-hidden="true" />
            Find a train
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-5 text-[13px] font-medium text-ink-muted">
            {meta.total} {meta.total === 1 ? "booking" : "bookings"}
          </p>

          <div className="mt-2.5 space-y-3">
            {bookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))}
          </div>

          <Pagination
            basePath="/dashboard/passenger/bookings"
            page={meta.page}
            totalPages={meta.totalPages}
            label="My bookings"
          />
        </>
      )}
    </div>
  )
}
