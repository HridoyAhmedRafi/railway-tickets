import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"
import type { ReactNode } from "react"
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  RefreshCw,
  TrainFront,
  Users,
} from "lucide-react"

import { PassengerDetailsForm } from "@/components/booking/passenger-details-form"
import { SiteFooter } from "@/components/shared/site-footer"
import { SiteHeader } from "@/components/shared/site-header"
import { ApiError } from "@/lib/api-client"
import { auth } from "@/lib/auth"
import { getActiveBooking, type Booking } from "@/lib/bookings-api"
import { toRole } from "@/lib/roles"
import { stationByCode } from "@/lib/stations"
import {
  bdt,
  bookingClosed,
  bookingCutoff,
  durationLabel,
  formatDhakaDateTime,
  formatJourneyDate,
  parseJourneyDate,
  parsePassengers,
  passengersLabel,
} from "@/lib/trip"
import { getTrain, type Train } from "@/lib/trains-api"

export const metadata: Metadata = {
  title: { absolute: "Passenger booking · RTBS" },
  description:
    "Review the train and trip you selected before continuing to passenger details.",
}

type BookingPageProps = {
  params: Promise<{ trainId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

const primaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg bg-forest-800 px-5 text-[14px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const secondaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg border border-forest-900/20 px-5 text-[14px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

function BookingStatePanel({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode
  title: string
  description: string
  children?: ReactNode
}) {
  return (
    <div className="mt-5 rounded-2xl border border-forest-900/12 bg-paper px-6 py-14 text-center shadow-[0_18px_44px_-38px_rgba(7,33,26,0.5)]">
      <span className="mx-auto grid size-12 place-items-center rounded-xl bg-forest-800 text-paper">
        {icon}
      </span>
      <h2 className="mt-5 font-heading text-[20px] font-semibold text-forest-900">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-[52ch] text-[14px] leading-[1.65] text-ink-muted">
        {description}
      </p>
      {children ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {children}
        </div>
      ) : null}
    </div>
  )
}

export default async function BookingPage({
  params,
  searchParams,
}: BookingPageProps) {
  const { trainId } = await params
  const query = await searchParams

  const from = stationByCode(first(query.from))
  const to = stationByCode(first(query.to))
  const route = from && to && from.code !== to.code ? { from, to } : null
  const date = parseJourneyDate(first(query.date))
  const passengers = parsePassengers(first(query.passengers))

  const returnQuery = new URLSearchParams()
  if (route) {
    returnQuery.set("from", route.from.code)
    returnQuery.set("to", route.to.code)
  }
  if (date) returnQuery.set("date", date)
  returnQuery.set("passengers", String(passengers))
  const searchHref = returnQuery.has("from")
    ? `/search?${returnQuery.toString()}`
    : "/search"
  const returnTo = `/booking/${encodeURIComponent(trainId)}?${returnQuery.toString()}`

  let train: Train | null = null
  let loadFailed = false

  try {
    train = await getTrain(trainId)
  } catch (error) {
    if (!(error instanceof ApiError) || error.status === 404) {
      train = null
    } else {
      loadFailed = true
    }
  }

  const duration = train
    ? durationLabel(train.departureTime, train.arrivalTime)
    : null

  const cutoff = date && train ? bookingCutoff(date, train.departureTime) : null
  const closed =
    date && train ? bookingClosed(date, train.departureTime) : false
  const cutoffLabel = cutoff ? formatDhakaDateTime(cutoff.toISOString()) : null

  // One unpaid hold blocks a second booking. Detect it server-side so the
  // passenger is offered their existing booking instead of a failing form.
  let activeBooking: Booking | null = null

  if (train && !closed) {
    const session = await auth.api.getSession({ headers: await headers() })

    if (session && toRole(session.user.role) === "passenger") {
      try {
        activeBooking = await getActiveBooking(session.user.id)
      } catch {
        activeBooking = null
      }
    }
  }

  const activeBookingDeadline =
    activeBooking?.paymentGraceUntil ?? activeBooking?.holdExpiresAt ?? null
  const activeBookingDeadlineLabel = activeBookingDeadline
    ? formatDhakaDateTime(activeBookingDeadline)
    : null
  const activeBookingIsSameTrip = Boolean(
    activeBooking &&
    activeBooking.trainId === trainId &&
    activeBooking.journey.serviceDate === date
  )

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />

      <main id="main" className="flex-1 scroll-mt-24 bg-paper">
        <section className="bg-panel pt-8 pb-28 sm:pt-10">
          <div className="mx-auto max-w-300 px-5 sm:px-6 lg:px-8">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-[13px] text-on-panel/55"
            >
              <Link
                href="/"
                className="rounded-sm underline decoration-on-panel/25 underline-offset-4 transition-colors hover:text-on-panel focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-4 focus-visible:ring-offset-panel focus-visible:outline-none motion-reduce:transition-none"
              >
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <Link
                href={searchHref}
                className="rounded-sm underline decoration-on-panel/25 underline-offset-4 transition-colors hover:text-on-panel focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-4 focus-visible:ring-offset-panel focus-visible:outline-none motion-reduce:transition-none"
              >
                Search
              </Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="text-on-panel/80">
                Booking
              </span>
            </nav>

            <p className="mt-8 text-[12px] font-semibold tracking-[0.16em] text-saffron-500 uppercase">
              Passenger booking
            </p>

            <h1 className="mt-2 font-heading text-[clamp(2rem,5vw,3.2rem)] leading-[1.04] font-semibold tracking-[-0.03em] text-on-panel">
              {train ? train.name : "Review your trip"}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {train ? (
                <span className="rounded-full border border-saffron-500/30 bg-saffron-500/10 px-3 py-1.5 font-mono text-[12px] font-semibold tracking-[0.08em] text-saffron-500">
                  {train.trainNumber}
                </span>
              ) : null}
              {route ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-on-panel/15 bg-on-panel/8 px-3 py-1.5 text-[13px] font-medium text-on-panel/75">
                  {route.from.name}
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                  {route.to.name}
                </span>
              ) : null}
              {date ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-on-panel/15 bg-on-panel/8 px-3 py-1.5 text-[13px] font-medium text-on-panel/75">
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  {formatJourneyDate(date)}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-2 rounded-full border border-on-panel/15 bg-on-panel/8 px-3 py-1.5 text-[13px] font-medium text-on-panel/75">
                <Users className="size-3.5" aria-hidden="true" />
                {passengersLabel(passengers)}
              </span>
            </div>

            <p className="mt-5 max-w-[56ch] text-[15px] leading-[1.65] text-on-panel/65">
              {train
                ? closed
                  ? "This train can no longer be booked for the selected date. Choose another train or journey date."
                  : activeBooking
                    ? "You already have an unpaid booking. Finish its payment before starting a new one."
                    : "Check the train, times, and fare, then add each passenger's details."
                : "This page holds the trip you picked from search. Use the link below to go back and choose a train."}
            </p>
          </div>
        </section>

        <section
          aria-label="Passenger booking"
          className="relative z-10 mx-auto -mt-16 max-w-300 scroll-mt-24 px-5 pb-20 sm:px-6 lg:px-8"
        >
          <div className="rounded-2xl border border-forest-900/12 bg-paper p-5 shadow-[0_18px_44px_-38px_rgba(7,33,26,0.5)] sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                href={searchHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg text-[13.5px] font-semibold text-forest-800 transition-colors hover:text-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to search results
              </Link>
              <span className="rounded-full bg-forest-800/8 px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-forest-800 uppercase">
                Booking
              </span>
            </div>

            {loadFailed ? (
              <BookingStatePanel
                icon={<RefreshCw className="size-5" aria-hidden="true" />}
                title="We couldn't load this train"
                description="The train service is unavailable right now. Your search is still saved, so you can go back to the results and try again."
              >
                <Link href={searchHref} className={primaryActionClass}>
                  Back to search results
                </Link>
                <Link href="/" className={secondaryActionClass}>
                  Back to home
                </Link>
              </BookingStatePanel>
            ) : !train ? (
              <BookingStatePanel
                icon={<TrainFront className="size-5" aria-hidden="true" />}
                title="Train not found"
                description="That train is no longer available. Go back to your search to pick another train on this route."
              >
                <Link href={searchHref} className={primaryActionClass}>
                  Back to search results
                </Link>
                <Link href="/" className={secondaryActionClass}>
                  Back to home
                </Link>
              </BookingStatePanel>
            ) : (
              <div className="mt-5 grid gap-8 border-t border-forest-900/10 pt-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-10">
                <div>
                  <h2 className="text-[11.5px] font-semibold tracking-[0.1em] text-ink-muted uppercase">
                    Your trip
                  </h2>

                  <p className="mt-3 font-mono text-[12px] font-semibold tracking-[0.12em] text-forest-700">
                    {train.trainNumber}
                  </p>
                  <p className="mt-1 font-heading text-[24px] leading-tight font-semibold [overflow-wrap:anywhere] text-forest-900">
                    {train.name}
                  </p>

                  <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3">
                    <div className="min-w-0">
                      <p className="font-heading text-[28px] leading-none font-semibold text-forest-900 tabular-nums">
                        {train.departureTime}
                      </p>
                      <p className="mt-2 text-[13.5px] font-medium [overflow-wrap:anywhere] text-ink">
                        {train.origin}
                      </p>
                    </div>

                    <div className="flex flex-col items-center gap-1.5 pt-1">
                      {duration ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold tracking-[0.06em] whitespace-nowrap text-ink-muted uppercase">
                          <Clock className="size-3" aria-hidden="true" />
                          {duration}
                        </span>
                      ) : null}
                      <span
                        aria-hidden="true"
                        className="flex items-center gap-1 text-forest-700"
                      >
                        <span className="h-px w-5 bg-forest-700/40" />
                        <ArrowRight className="size-3.5" strokeWidth={2.4} />
                        <span className="h-px w-5 bg-forest-700/40" />
                      </span>
                    </div>

                    <div className="min-w-0 text-right">
                      <p className="font-heading text-[28px] leading-none font-semibold text-forest-900 tabular-nums">
                        {train.arrivalTime}
                      </p>
                      <p className="mt-2 text-[13.5px] font-medium [overflow-wrap:anywhere] text-ink">
                        {train.destination}
                      </p>
                    </div>
                  </div>

                  <dl className="mt-7 grid gap-x-6 gap-y-4 border-t border-forest-900/10 pt-5 sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                        Journey date
                      </dt>
                      <dd className="mt-1.5 text-[14px] font-medium text-forest-900">
                        {date ? formatJourneyDate(date) : "Not set"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                        Passengers
                      </dt>
                      <dd className="mt-1.5 text-[14px] font-medium text-forest-900">
                        {passengersLabel(passengers)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <aside className="rounded-xl border border-forest-900/12 bg-paper-dim/40 p-5">
                  <h2 className="text-[11.5px] font-semibold tracking-[0.1em] text-ink-muted uppercase">
                    Fare summary
                  </h2>

                  <dl className="mt-4 space-y-3 text-[14px]">
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-muted">Fare per passenger</dt>
                      <dd className="font-medium text-forest-900 tabular-nums">
                        {bdt(train.fareMinor)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-muted">
                        {passengersLabel(passengers)}
                      </dt>
                      <dd className="font-medium text-forest-900 tabular-nums">
                        × {passengers}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-forest-900/12 pt-4">
                    <p className="text-[13px] font-semibold text-forest-900">
                      Total
                    </p>
                    <p className="font-heading text-[22px] font-semibold text-forest-900 tabular-nums">
                      {bdt(train.fareMinor * passengers)}
                    </p>
                  </div>

                  <p className="mt-4 text-[12.5px] leading-[1.6] text-ink-muted">
                    {closed
                      ? `Booking closed${cutoffLabel ? ` at ${cutoffLabel}` : ""}. Choose another train or journey date to continue.`
                      : "Seat selection is not connected yet. Book saves your passenger details as an unpaid booking and takes you to payment."}
                  </p>
                </aside>
              </div>
            )}
          </div>

          {train ? (
            closed ? (
              <section
                aria-labelledby="booking-closed-heading"
                className="mt-5 rounded-2xl border border-forest-900/12 bg-paper p-5 shadow-[0_18px_44px_-38px_rgba(7,33,26,0.5)] sm:p-7"
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-forest-800 text-paper">
                    <Clock className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="booking-closed-heading"
                      className="font-heading text-[20px] font-semibold text-forest-900"
                    >
                      Booking closed for this train
                    </h2>
                    <p className="mt-1.5 max-w-[62ch] text-[13.5px] leading-[1.65] text-ink-muted">
                      Booking closes 5 minutes before departure.
                      {cutoffLabel
                        ? ` ${train.trainNumber} closed at ${cutoffLabel}.`
                        : ""}{" "}
                      Choose another train or a later journey date.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <Link href={searchHref} className={primaryActionClass}>
                        Back to search results
                      </Link>
                      <Link href="/" className={secondaryActionClass}>
                        Back to home
                      </Link>
                    </div>
                  </div>
                </div>
              </section>
            ) : activeBooking ? (
              <section
                aria-labelledby="unpaid-booking-heading"
                className="mt-5 rounded-2xl border border-forest-900/12 bg-paper p-5 shadow-[0_18px_44px_-38px_rgba(7,33,26,0.5)] sm:p-7"
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-forest-800 text-paper">
                    <Clock className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2
                      id="unpaid-booking-heading"
                      className="font-heading text-[20px] font-semibold text-forest-900"
                    >
                      {activeBookingIsSameTrip
                        ? "This trip is already booked and unpaid"
                        : "You have an unpaid booking in progress"}
                    </h2>
                    <p className="mt-1.5 max-w-[62ch] text-[13.5px] leading-[1.65] text-ink-muted">
                      One unpaid booking is allowed at a time. Continue to
                      payment to finish it before starting another booking.
                    </p>

                    <dl className="mt-5 grid gap-x-8 gap-y-4 rounded-xl border border-forest-900/12 bg-paper-dim/30 p-4 sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          Train
                        </dt>
                        <dd className="mt-1 text-[14px] font-medium [overflow-wrap:anywhere] text-forest-900">
                          {activeBooking.train.number}{" "}
                          {activeBooking.train.name}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          Trip
                        </dt>
                        <dd className="mt-1 text-[14px] font-medium [overflow-wrap:anywhere] text-forest-900">
                          {activeBooking.journey.fromStation}{" "}
                          <span aria-hidden="true">→</span>{" "}
                          {activeBooking.journey.toStation}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          Journey date
                        </dt>
                        <dd className="mt-1 text-[14px] font-medium text-forest-900">
                          {activeBooking.journey.serviceDate
                            ? formatJourneyDate(
                                activeBooking.journey.serviceDate
                              )
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          PNR
                        </dt>
                        <dd className="mt-1 font-mono text-[14px] font-semibold tracking-[0.08em] text-forest-900">
                          {activeBooking.pnr || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          Total
                        </dt>
                        <dd className="mt-1 text-[14px] font-medium text-forest-900 tabular-nums">
                          {bdt(activeBooking.totalMinor)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          Seats held until
                        </dt>
                        <dd className="mt-1 text-[14px] font-medium text-forest-900">
                          {activeBookingDeadlineLabel ?? "—"}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-5 flex flex-wrap gap-3">
                      <Link
                        href={`/payment/${activeBooking.id}`}
                        className={primaryActionClass}
                      >
                        Continue to payment
                      </Link>
                      <Link href={searchHref} className={secondaryActionClass}>
                        Back to search results
                      </Link>
                    </div>
                  </div>
                </div>
              </section>
            ) : (
              <PassengerDetailsForm
                key={`passengers-${passengers}`}
                trainId={train.id}
                journeyDate={date}
                passengers={passengers}
                returnTo={returnTo}
              />
            )
          ) : null}
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
