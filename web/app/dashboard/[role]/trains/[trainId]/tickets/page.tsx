import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Ticket } from "lucide-react"

import { ApiError } from "@/lib/api-client"
import { listTrainBookings, type Booking } from "@/lib/bookings-api"
import { dashboardPath, roleFromSegment } from "@/lib/roles"
import { getTrain } from "@/lib/trains-api"
import {
  bdt,
  formatDhakaClock,
  formatDhakaDateTime,
  formatJourneyDate,
  passengersLabel,
} from "@/lib/trip"

export const metadata: Metadata = {
  title: { absolute: "Tickets · RTBS Operations" },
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

const backLinkClass =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-forest-900/20 px-4 text-[13.5px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const headCellClass =
  "px-4 py-2.5 text-[10.5px] font-semibold tracking-[0.08em] whitespace-nowrap uppercase"

function statusKey(booking: Booking): string {
  return booking.status === "pending_payment" && booking.paymentExpired
    ? "expired"
    : booking.status
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "The bookings for this train could not be loaded right now."
}

export default async function TrainTicketsPage({
  params,
}: PageProps<"/dashboard/[role]/trains/[trainId]/tickets">) {
  const { role: segment, trainId } = await params
  const role = roleFromSegment(segment)

  // Tickets are an admin console view for now; operators do not have the link.
  if (role !== "admin") notFound()

  const train = await getTrain(trainId).catch(() => null)

  let bookings: Booking[] = []
  let loadError: string | null = null

  try {
    bookings = await listTrainBookings(trainId)
  } catch (error) {
    loadError = errorMessage(error)
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <header className="max-w-2xl">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
            Admin console
          </p>
          <h1 className="mt-2 font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
            Tickets
          </h1>
          <p className="mt-3 text-[15px] leading-[1.6] text-ink-muted">
            {train
              ? `Bookings stored for ${train.name} · ${train.number}.`
              : "Bookings stored for this train."}
          </p>
        </header>

        <Link href={`${dashboardPath(role)}/trains`} className={backLinkClass}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to trains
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
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-forest-900/20 bg-paper/60 px-5 py-10 text-center">
          <Ticket
            className="mx-auto size-6 text-forest-700"
            aria-hidden="true"
          />
          <p className="mt-3 text-[14.5px] font-semibold text-forest-900">
            No bookings for this train yet
          </p>
          <p className="mx-auto mt-1 max-w-md text-[13.5px] leading-[1.55] text-ink-muted">
            Bookings appear here as soon as a passenger holds a seat on this
            train.
          </p>
        </div>
      ) : (
        <section aria-labelledby="train-bookings-heading" className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2
              id="train-bookings-heading"
              className="font-heading text-[18px] font-semibold text-forest-900"
            >
              Bookings
            </h2>
            <p className="text-[13px] font-medium text-ink-muted">
              {bookings.length} {bookings.length === 1 ? "booking" : "bookings"}
            </p>
          </div>

          <div className="mt-3 overflow-x-auto rounded-xl border border-forest-900/12 bg-paper">
            <table className="w-full min-w-[820px] text-left">
              <thead>
                <tr className="border-b border-forest-900/10 bg-paper-dim/50 text-ink-muted">
                  <th scope="col" className={headCellClass}>
                    PNR
                  </th>
                  <th scope="col" className={headCellClass}>
                    Passengers
                  </th>
                  <th scope="col" className={headCellClass}>
                    Journey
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
        </section>
      )}
    </div>
  )
}
