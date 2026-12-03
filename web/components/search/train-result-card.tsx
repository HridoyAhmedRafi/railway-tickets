"use client"

import { ArrowRight } from "lucide-react"

/** Only the fields the results card needs, so nothing private reaches the client. */
type TrainResult = {
  id: string
  name: string
  trainNumber: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  fareMinor: number
}

function bdt(amountMinor: number): string {
  return `${(amountMinor / 100).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })} BDT`
}

function minutesOf(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null

  return hours * 60 + minutes
}

function durationLabel(departure: string, arrival: string): string | null {
  const start = minutesOf(departure)
  const end = minutesOf(arrival)
  if (start === null || end === null) return null

  const total = (end - start + 24 * 60) % (24 * 60)
  const hours = Math.floor(total / 60)
  const minutes = total % 60

  if (hours && minutes) return `${hours}h ${minutes}m`
  if (hours) return `${hours}h`
  return `${minutes}m`
}

function TrainResultCard({
  train,
  passengers,
}: {
  train: TrainResult
  passengers: number
}) {
  // Selection and seat choice are not connected yet.
  function handleSelectTrain() {}

  const duration = durationLabel(train.departureTime, train.arrivalTime)
  const passengerLabel = `for ${passengers} ${
    passengers === 1 ? "passenger" : "passengers"
  }`

  return (
    <article className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-forest-900/12 bg-paper shadow-[0_16px_40px_-34px_rgba(7,33,26,0.55)] transition-[border-color,box-shadow] hover:border-forest-900/25 hover:shadow-[0_22px_48px_-32px_rgba(7,33,26,0.45)] motion-reduce:transition-none">
      <div className="border-b border-forest-900/10 px-5 py-4">
        <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-forest-700">
          {train.trainNumber}
        </p>
        <h3 className="mt-1 font-heading text-[19px] leading-tight font-semibold text-forest-900 [overflow-wrap:anywhere]">
          {train.name}
        </h3>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 px-5 py-4">
        <div className="min-w-0">
          <p className="font-heading text-[22px] leading-none font-semibold tabular-nums text-forest-900">
            {train.departureTime}
          </p>
          <p className="mt-1.5 truncate text-[13px] font-medium text-ink">
            {train.origin}
          </p>
        </div>

        <div className="flex flex-col items-center gap-1.5 pt-0.5">
          {duration ? (
            <span className="text-[10.5px] font-semibold tracking-[0.06em] whitespace-nowrap text-ink-muted uppercase">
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
          <p className="font-heading text-[22px] leading-none font-semibold tabular-nums text-forest-900">
            {train.arrivalTime}
          </p>
          <p className="mt-1.5 truncate text-[13px] font-medium text-ink">
            {train.destination}
          </p>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-forest-900/10 bg-paper-dim/40 px-5 py-4">
        <div className="min-w-0">
          <p className="text-[10.5px] font-semibold tracking-[0.1em] text-ink-muted uppercase">
            Fare / passenger
          </p>
          <p className="mt-1 font-heading text-[18px] font-semibold text-forest-900">
            {bdt(train.fareMinor)}
          </p>
          <p className="mt-0.5 text-[12px] text-ink-muted [overflow-wrap:anywhere]">
            {bdt(train.fareMinor * passengers)} total {passengerLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSelectTrain}
          aria-label={`Select ${train.name} (${train.trainNumber})`}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-forest-800 px-4 text-[13.5px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"
        >
          Select train
        </button>
      </div>
    </article>
  )
}

export { TrainResultCard }
export type { TrainResult }
