import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import {
  ArrowRight,
  CalendarDays,
  RefreshCw,
  TrainFront,
  Users,
} from "lucide-react"

import { TripSearchForm } from "@/components/home/trip-search-form"
import {
  TrainResultCard,
  type TrainResult,
} from "@/components/search/train-result-card"
import { SiteFooter } from "@/components/shared/site-footer"
import { SiteHeader } from "@/components/shared/site-header"
import { stationByCode } from "@/lib/stations"
import { listTrains } from "@/lib/trains-api"

export const metadata: Metadata = {
  title: { absolute: "Search trains · RTBS" },
  description:
    "Search trains across Bangladesh by route, journey date, and passenger count.",
}

type SearchPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function parseJourneyDate(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null

  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  return value
}

function formatJourneyDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))

  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date)
}

function passengersLabel(count: number): string {
  return `${count} ${count === 1 ? "passenger" : "passengers"}`
}

const primaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg bg-forest-800 px-5 text-[14px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const secondaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg border border-forest-900/20 px-5 text-[14px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

function ResultsPanel({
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
      <h3 className="mt-5 font-heading text-[20px] font-semibold text-forest-900">
        {title}
      </h3>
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

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams

  const from = stationByCode(first(params.from))
  const to = stationByCode(first(params.to))
  const route = from && to && from.code !== to.code ? { from, to } : null
  const date = parseJourneyDate(first(params.date))

  const requestedPassengers = Number(first(params.passengers) ?? 1)
  const passengers =
    Number.isInteger(requestedPassengers) &&
    requestedPassengers >= 1 &&
    requestedPassengers <= 4
      ? requestedPassengers
      : 1

  const dateLabel = date ? formatJourneyDate(date) : "Choose a date"

  let matchingTrains: TrainResult[] = []
  let schedulesUnavailable = false

  if (route) {
    try {
      const trains = await listTrains({
        origin: route.from.name,
        destination: route.to.name,
      })

      matchingTrains = trains.map((train) => ({
        id: train.id,
        name: train.name,
        trainNumber: train.trainNumber,
        origin: train.origin,
        destination: train.destination,
        departureTime: train.departureTime,
        arrivalTime: train.arrivalTime,
        fareMinor: train.fareMinor,
      }))
    } catch {
      schedulesUnavailable = true
    }
  }

  const resultCount = matchingTrains.length
  const retryQuery = new URLSearchParams({
    from: route?.from.code ?? "",
    to: route?.to.code ?? "",
    passengers: String(passengers),
  })
  if (date) retryQuery.set("date", date)
  const retryHref = `/search?${retryQuery.toString()}`

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />

      <main id="main" className="flex-1 scroll-mt-24 bg-paper">
        <section className="bg-forest-900 pb-28 pt-8 sm:pt-10">
          <div className="mx-auto max-w-300 px-5 sm:px-6 lg:px-8">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-[13px] text-paper/55"
            >
              <Link
                href="/"
                className="rounded-sm underline decoration-paper/25 underline-offset-4 transition-colors hover:text-paper focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-4 focus-visible:ring-offset-forest-900 focus-visible:outline-none motion-reduce:transition-none"
              >
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="text-paper/80">
                Search
              </span>
            </nav>

            <p className="mt-8 text-[12px] font-semibold tracking-[0.16em] text-saffron-500 uppercase">
              Trip search
            </p>

            <h1 className="mt-2 font-heading text-[clamp(2.1rem,5.5vw,3.6rem)] leading-[1.02] font-semibold tracking-[-0.03em] text-paper">
              {route ? (
                <>
                  {route.from.name}
                  <span className="sr-only"> to </span>
                  <ArrowRight
                    aria-hidden="true"
                    strokeWidth={2.4}
                    className="mx-2 inline size-[0.5em] align-[0.06em] text-saffron-500"
                  />
                  {route.to.name}
                </>
              ) : (
                "Search trains"
              )}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-paper/15 bg-paper/8 px-3 py-1.5 text-[13px] font-medium text-paper/75">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {dateLabel}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-paper/15 bg-paper/8 px-3 py-1.5 text-[13px] font-medium text-paper/75">
                <Users className="size-3.5" aria-hidden="true" />
                {passengersLabel(passengers)}
              </span>
              {route ? (
                <span className="rounded-full border border-saffron-500/30 bg-saffron-500/10 px-3 py-1.5 font-mono text-[12px] font-semibold tracking-[0.08em] text-saffron-500">
                  {route.from.code} → {route.to.code}
                </span>
              ) : null}
            </div>

            <p className="mt-5 max-w-[56ch] text-[15px] leading-[1.65] text-paper/65">
              {route
                ? "Change any part of the search here, then run it again. Results for this route will appear below."
                : "Choose where you are travelling from and to, pick a journey date, and add your passengers. You can start a new search from this page."}
            </p>
          </div>
        </section>

        <div
          id="trip-search"
          className="relative z-10 mx-auto -mt-16 max-w-300 scroll-mt-24 px-5 sm:px-6 lg:px-8"
        >
          <TripSearchForm
            key={`${route?.from.code ?? ""}-${route?.to.code ?? ""}-${date ?? ""}-${passengers}`}
            initialFrom={route?.from.code}
            initialTo={route?.to.code}
            initialDate={date ?? undefined}
            initialPassengers={passengers}
          />
        </div>

        <section
          aria-labelledby="results-heading"
          className="mx-auto max-w-300 px-5 pb-20 sm:px-6 lg:px-8"
        >
          <div className="mt-10 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="results-heading"
                className="font-heading text-[22px] font-semibold tracking-[-0.01em] text-forest-900"
              >
                Train results
              </h2>
              <p className="mt-1 text-[13.5px] text-ink-muted">
                {route
                  ? `${route.from.name} to ${route.to.name} · ${dateLabel} · ${passengersLabel(passengers)}`
                  : "Waiting for a route, date, and passenger count."}
              </p>
            </div>
            <span className="rounded-full bg-forest-800/8 px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-forest-800 uppercase">
              {route
                ? schedulesUnavailable
                  ? "Schedules unavailable"
                  : `${resultCount} ${resultCount === 1 ? "train" : "trains"}`
                : "No route selected"}
            </span>
          </div>

          {!route ? (
            <ResultsPanel
              icon={<TrainFront className="size-5" aria-hidden="true" />}
              title="Start with a route"
              description="Pick an origin and destination above, choose the journey date and passenger count, then submit the form to see every train on that route."
            >
              <a href="#trip-search" className={primaryActionClass}>
                Adjust search
              </a>
            </ResultsPanel>
          ) : schedulesUnavailable ? (
            <ResultsPanel
              icon={<RefreshCw className="size-5" aria-hidden="true" />}
              title="We couldn't load train schedules"
              description="The train service is unavailable right now. Your search is saved in this page address, so you can try again without retyping it."
            >
              <Link href={retryHref} className={primaryActionClass}>
                Try again
              </Link>
              <Link href="/" className={secondaryActionClass}>
                Back to home
              </Link>
            </ResultsPanel>
          ) : resultCount === 0 ? (
            <ResultsPanel
              icon={<TrainFront className="size-5" aria-hidden="true" />}
              title="No trains found"
              description={`We couldn't find a train from ${route.from.name} to ${route.to.name}. Try another route or journey date.`}
            >
              <a href="#trip-search" className={primaryActionClass}>
                Adjust search
              </a>
            </ResultsPanel>
          ) : (
            <ul className="mt-5 grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {matchingTrains.map((train) => (
                <li key={train.id} className="flex min-w-0">
                  <TrainResultCard train={train} passengers={passengers} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
