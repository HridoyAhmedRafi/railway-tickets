import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  RefreshCw,
  Ticket,
  TrainFront,
  Users,
} from "lucide-react"

import { SiteFooter } from "@/components/shared/site-footer"
import { SiteHeader } from "@/components/shared/site-header"
import { ApiError } from "@/lib/api-client"
import { stationByCode } from "@/lib/stations"
import {
  bdt,
  durationLabel,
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

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />

      <main id="main" className="flex-1 scroll-mt-24 bg-paper">
        <section className="bg-forest-900 pt-8 pb-28 sm:pt-10">
          <div className="mx-auto max-w-300 px-5 sm:px-6 lg:px-8">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-[13px] text-paper/55"
            >
              <Link
                href="/"
                className="rounded-sm underline decoration-paper/25 underline-offset-4 transition-colors hover:text-paper focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-4 focus-visible:ring-offset-forest-900 focus-visible:outline-none motion-reduce:transition-none"
              >
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <Link
                href={searchHref}
                className="rounded-sm underline decoration-paper/25 underline-offset-4 transition-colors hover:text-paper focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-4 focus-visible:ring-offset-forest-900 focus-visible:outline-none motion-reduce:transition-none"
              >
                Search
              </Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="text-paper/80">
                Booking
              </span>
            </nav>

            <p className="mt-8 text-[12px] font-semibold tracking-[0.16em] text-saffron-500 uppercase">
              Passenger booking
            </p>

            <h1 className="mt-2 font-heading text-[clamp(2rem,5vw,3.2rem)] leading-[1.04] font-semibold tracking-[-0.03em] text-paper">
              {train ? train.name : "Review your trip"}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {train ? (
                <span className="rounded-full border border-saffron-500/30 bg-saffron-500/10 px-3 py-1.5 font-mono text-[12px] font-semibold tracking-[0.08em] text-saffron-500">
                  {train.trainNumber}
                </span>
              ) : null}
              {route ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-paper/15 bg-paper/8 px-3 py-1.5 text-[13px] font-medium text-paper/75">
                  {route.from.name}
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                  {route.to.name}
                </span>
              ) : null}
              {date ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-paper/15 bg-paper/8 px-3 py-1.5 text-[13px] font-medium text-paper/75">
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  {formatJourneyDate(date)}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-2 rounded-full border border-paper/15 bg-paper/8 px-3 py-1.5 text-[13px] font-medium text-paper/75">
                <Users className="size-3.5" aria-hidden="true" />
                {passengersLabel(passengers)}
              </span>
            </div>

            <p className="mt-5 max-w-[56ch] text-[15px] leading-[1.65] text-paper/65">
              {train
                ? "Check the train, times, and fare below. Passenger details and seats come next."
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
                  <p className="mt-1 font-heading text-[24px] leading-tight font-semibold text-forest-900 [overflow-wrap:anywhere]">
                    {train.name}
                  </p>

                  <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3">
                    <div className="min-w-0">
                      <p className="font-heading text-[28px] leading-none font-semibold tabular-nums text-forest-900">
                        {train.departureTime}
                      </p>
                      <p className="mt-2 text-[13.5px] font-medium text-ink [overflow-wrap:anywhere]">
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
                      <p className="font-heading text-[28px] leading-none font-semibold tabular-nums text-forest-900">
                        {train.arrivalTime}
                      </p>
                      <p className="mt-2 text-[13.5px] font-medium text-ink [overflow-wrap:anywhere]">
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
                      <dd className="font-medium tabular-nums text-forest-900">
                        {bdt(train.fareMinor)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-muted">
                        {passengersLabel(passengers)}
                      </dt>
                      <dd className="font-medium tabular-nums text-forest-900">
                        × {passengers}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-forest-900/12 pt-4">
                    <p className="text-[13px] font-semibold text-forest-900">
                      Total
                    </p>
                    <p className="font-heading text-[22px] font-semibold tabular-nums text-forest-900">
                      {bdt(train.fareMinor * passengers)}
                    </p>
                  </div>

                  <p className="mt-4 text-[12.5px] leading-[1.6] text-ink-muted">
                    Seat selection and payment are not connected yet, so nothing
                    will be charged from this page.
                  </p>
                </aside>
              </div>
            )}
          </div>

          {train ? (
            <div className="mt-5 rounded-2xl border border-dashed border-forest-900/20 bg-paper px-6 py-10 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-xl bg-forest-800/8 text-forest-800">
                <Ticket className="size-5" aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-heading text-[19px] font-semibold text-forest-900">
                Passenger details come next
              </h2>
              <p className="mx-auto mt-2 max-w-[54ch] text-[13.5px] leading-[1.65] text-ink-muted">
                Seat choice, passenger information, and payment will be added
                here. For now, this page confirms the train you selected and
                keeps your search one click away.
              </p>
            </div>
          ) : null}
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
