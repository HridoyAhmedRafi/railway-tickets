import Link from "next/link"
import {
  ArrowRight,
  CircleDollarSign,
  Gauge,
  Ticket,
  TicketCheck,
} from "lucide-react"

import type { Overview } from "@/lib/stats-api"
import { bdt } from "@/lib/trip"

const cardClass = "rounded-xl border border-forest-900/12 bg-paper p-5"
const statLabelClass =
  "text-[12px] font-semibold tracking-[0.1em] text-ink-muted uppercase"
const statValueClass =
  "mt-2 font-heading text-[30px] leading-none font-semibold text-forest-900 tabular-nums"
const cardHintClass = "mt-2 text-[13px] leading-[1.5] text-ink-muted"

const statusLabels: Record<string, string> = {
  confirmed: "Confirmed",
  pending_payment: "Unpaid",
  cancelled: "Cancelled",
  expired: "Expired",
}

const statusBars: Record<string, string> = {
  confirmed: "bg-forest-700",
  pending_payment: "bg-saffron-500",
  cancelled: "bg-red-600",
  expired: "bg-forest-900/25",
}

const statusOrder = ["confirmed", "pending_payment", "cancelled", "expired"]

function dayLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00+06:00`)

  if (Number.isNaN(parsed.getTime())) return date

  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Dhaka",
  }).format(parsed)
}

/**
 * Shared monitoring overview for the admin and operator dashboards. Every
 * number is already aggregated by the API; this only formats it.
 */
function MonitoringOverview({
  overview,
  base,
}: {
  overview: Overview
  base: string
}) {
  const { totals, fleet } = overview
  const weekBookings = overview.last7Days.reduce(
    (sum, day) => sum + day.bookings,
    0
  )
  const weekRevenue = overview.last7Days.reduce(
    (sum, day) => sum + day.confirmedRevenueMinor,
    0
  )
  const maxDay = Math.max(1, ...overview.last7Days.map((day) => day.bookings))
  const statuses = statusOrder.map((status) => ({
    status,
    count:
      overview.statusCounts.find((row) => row.status === status)?.count ?? 0,
  }))
  const utilizationWidth = Math.min(100, Math.max(0, fleet.utilizationPercent))

  return (
    <>
      <section aria-labelledby="metrics-heading" className="mt-8">
        <h2 id="metrics-heading" className="sr-only">
          Key metrics
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className={cardClass}>
            <div className="flex items-start justify-between gap-3">
              <p className={statLabelClass}>Confirmed revenue</p>
              <CircleDollarSign
                className="size-4 shrink-0 text-forest-700"
                aria-hidden="true"
              />
            </div>
            <p className={statValueClass}>
              {bdt(totals.confirmedRevenueMinor)}
            </p>
            <p className={cardHintClass}>
              From {totals.confirmedBookings}{" "}
              {totals.confirmedBookings === 1
                ? "paid booking"
                : "paid bookings"}
              .
            </p>
          </div>

          <div className={cardClass}>
            <div className="flex items-start justify-between gap-3">
              <p className={statLabelClass}>Confirmed tickets</p>
              <TicketCheck
                className="size-4 shrink-0 text-forest-700"
                aria-hidden="true"
              />
            </div>
            <p className={statValueClass}>{totals.confirmedPassengers}</p>
            <p className={cardHintClass}>
              Passengers travelling on confirmed bookings.
            </p>
          </div>

          <div className={cardClass}>
            <div className="flex items-start justify-between gap-3">
              <p className={statLabelClass}>Total bookings</p>
              <Ticket
                className="size-4 shrink-0 text-forest-700"
                aria-hidden="true"
              />
            </div>
            <p className={statValueClass}>{totals.bookings}</p>
            <p className={cardHintClass}>Every status combined.</p>
          </div>

          <div className={cardClass}>
            <div className="flex items-start justify-between gap-3">
              <p className={statLabelClass}>Seat utilization</p>
              <Gauge
                className="size-4 shrink-0 text-forest-700"
                aria-hidden="true"
              />
            </div>
            <p className={statValueClass}>{fleet.utilizationPercent}%</p>
            <p className={cardHintClass}>
              {fleet.confirmedSeats} of {fleet.capacity} seats sold.
            </p>
            <div className="mt-3 h-1.5 rounded-full bg-forest-900/8">
              <div
                className="h-full rounded-full bg-saffron-500"
                style={{ width: `${utilizationWidth}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section
          aria-labelledby="status-heading"
          className="rounded-xl border border-forest-900/12 bg-paper p-5"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="status-heading"
              className="font-heading text-[18px] font-semibold text-forest-900"
            >
              Bookings by status
            </h2>
            <p className="text-[12.5px] text-ink-muted">
              {totals.bookings} total
            </p>
          </div>

          <ul className="mt-4 space-y-3">
            {statuses.map(({ status, count }) => {
              const percent =
                totals.bookings > 0
                  ? Math.round((count / totals.bookings) * 100)
                  : 0
              const width = count > 0 ? Math.max(percent, 3) : 0

              return (
                <li key={status}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[13px] font-medium text-forest-900">
                      {statusLabels[status] ?? status}
                    </span>
                    <span className="text-[12.5px] text-ink-muted tabular-nums">
                      {count} · {percent}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-forest-900/8">
                    <div
                      className={`h-full rounded-full ${
                        statusBars[status] ?? "bg-forest-900/25"
                      }`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section
          aria-labelledby="week-heading"
          className="rounded-xl border border-forest-900/12 bg-paper p-5"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="week-heading"
              className="font-heading text-[18px] font-semibold text-forest-900"
            >
              Last 7 days
            </h2>
            <p className="text-[12.5px] text-ink-muted tabular-nums">
              {weekBookings} {weekBookings === 1 ? "booking" : "bookings"} ·{" "}
              {bdt(weekRevenue)}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-[5rem_minmax(0,1fr)_1.5rem_5.5rem] gap-3 text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
            <span>Day</span>
            <span className="col-span-2">Bookings</span>
            <span className="text-right">Revenue</span>
          </div>

          <ul className="mt-2 space-y-2">
            {overview.last7Days.map((day) => (
              <li
                key={day.date}
                className="grid grid-cols-[5rem_minmax(0,1fr)_1.5rem_5.5rem] items-center gap-3"
              >
                <span className="text-[12px] whitespace-nowrap text-ink-muted">
                  {dayLabel(day.date)}
                </span>
                <div className="h-2 rounded-full bg-forest-900/8">
                  <div
                    className="h-full rounded-full bg-forest-700"
                    style={{
                      width: `${Math.round((day.bookings / maxDay) * 100)}%`,
                    }}
                  />
                </div>
                <span className="text-right text-[12.5px] font-semibold text-forest-900 tabular-nums">
                  {day.bookings}
                </span>
                <span className="text-right text-[12px] whitespace-nowrap text-ink-muted tabular-nums">
                  {day.confirmedRevenueMinor
                    ? bdt(day.confirmedRevenueMinor)
                    : "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="fleet-heading" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2
            id="fleet-heading"
            className="font-heading text-[18px] font-semibold text-forest-900"
          >
            Fleet
          </h2>
          <Link
            href={`${base}/trains`}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-forest-800 underline decoration-saffron-500 underline-offset-2 hover:text-forest-900 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
          >
            View trains
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className={cardClass}>
            <p className={statLabelClass}>Trains</p>
            <p className={statValueClass}>{fleet.trains}</p>
            <p className={cardHintClass}>Active fleet records.</p>
          </div>
          <div className={cardClass}>
            <p className={statLabelClass}>Seats offered</p>
            <p className={statValueClass}>{fleet.capacity}</p>
            <p className={cardHintClass}>Capacity across the fleet.</p>
          </div>
          <div className={cardClass}>
            <p className={statLabelClass}>Seats sold</p>
            <p className={statValueClass}>{fleet.confirmedSeats}</p>
            <p className={cardHintClass}>
              {fleet.utilizationPercent}% of offered seats.
            </p>
          </div>
        </div>
      </section>
    </>
  )
}

export { MonitoringOverview }
