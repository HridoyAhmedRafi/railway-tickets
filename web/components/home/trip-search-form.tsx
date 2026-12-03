"use client"

import * as React from "react"
import { ChevronDown, TriangleAlert } from "lucide-react"

import { stations } from "@/lib/stations"
import { cn } from "@/lib/utils"

const controlClass =
  "mt-0.5 h-11 w-full min-w-0 appearance-none rounded-md bg-transparent text-[15px] font-medium text-ink outline-none transition-colors focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper aria-invalid:ring-2 aria-invalid:ring-alert/60 aria-invalid:ring-offset-2 aria-invalid:ring-offset-paper motion-reduce:transition-none"

function toLocalDate(date: Date) {
  const month = `${date.getMonth() + 1}`.padStart(2, "0")
  const day = `${date.getDate()}`.padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

function Field({
  htmlFor,
  label,
  children,
  className,
}: {
  htmlFor: string
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("bg-paper px-4 pt-2.5 pb-3 md:px-5", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-[12px] font-semibold tracking-[0.01em] text-ink-muted"
      >
        {label}
      </label>
      {children}
    </div>
  )
}

function StationSelect({
  id,
  name,
  label,
  value,
  onChange,
  invalid,
}: {
  id: string
  name: string
  label: string
  value: string
  onChange: (value: string) => void
  invalid: boolean
}) {
  return (
    <Field htmlFor={id} label={label}>
      <div className="relative">
        <select
          id={id}
          name={name}
          required
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? "search-error" : undefined}
          onChange={(event) => onChange(event.target.value)}
          className={cn(controlClass, "cursor-pointer pr-6 scheme-light")}
        >
          <option value="" disabled className="bg-paper text-ink-muted">
            Select station
          </option>
          {stations.map((station) => (
            <option
              key={station.code}
              value={station.code}
              className="bg-paper text-ink"
            >
              {station.name} ({station.code})
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-0.5 size-4 -translate-y-1/2 text-forest-700"
        />
      </div>
    </Field>
  )
}

function JourneyConnector() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center bg-paper lg:px-1.5"
    >
      <span className="h-px w-full bg-forest-900/10 lg:hidden" />
      <span className="hidden w-full items-center gap-2 lg:flex">
        <span className="h-px flex-1 bg-[repeating-linear-gradient(90deg,#0c2f2547_0_5px,transparent_5px_9px)]" />
        <span className="size-1.5 shrink-0 rounded-full bg-forest-700" />
        <span className="h-px flex-1 bg-[repeating-linear-gradient(90deg,#0c2f2547_0_5px,transparent_5px_9px)]" />
      </span>
    </div>
  )
}

function TripSearchForm({
  initialFrom,
  initialTo,
  initialDate,
  initialPassengers,
}: {
  initialFrom?: string
  initialTo?: string
  initialDate?: string
  initialPassengers?: number
} = {}) {
  const [from, setFrom] = React.useState(initialFrom ?? "")
  const [to, setTo] = React.useState(initialTo ?? "")
  const [error, setError] = React.useState<{
    message: string
    field: string
  } | null>(null)
  const dateRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    // The native date input is initialised outside React so the server and
    // client never disagree about "today" across timezones.
    const input = dateRef.current
    if (!input) return

    const current = toLocalDate(new Date())
    input.min = current
    if (!input.value) input.value = current
  }, [])

  function fail(message: string, field: string) {
    setError({ message, field })
    document.getElementById(field)?.focus()
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (!from) {
      event.preventDefault()
      fail("Choose an origin station.", "from-station")
      return
    }
    if (!to) {
      event.preventDefault()
      fail("Choose a destination station.", "to-station")
      return
    }
    if (from === to) {
      event.preventDefault()
      fail("Origin and destination must be different.", "to-station")
      return
    }
    if (!dateRef.current?.value) {
      event.preventDefault()
      fail("Choose a journey date.", "journey-date")
      return
    }
    if (dateRef.current.value < toLocalDate(new Date())) {
      event.preventDefault()
      fail("Choose today or a later date.", "journey-date")
      return
    }
    setError(null)
  }

  return (
    <form
      action="/search"
      method="get"
      noValidate
      onSubmit={handleSubmit}
      className="overflow-hidden rounded-[18px] border border-t-[3px] border-forest-900/10 border-t-saffron-500 bg-forest-900/10 shadow-[0_28px_60px_-32px_rgba(7,33,26,0.55)]"
    >
      <div className="grid grid-cols-1 gap-px lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,0.85fr)_auto]">
        <div className="grid min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)]">
          <StationSelect
            id="from-station"
            name="from"
            label="From station"
            value={from}
            invalid={error?.field === "from-station"}
            onChange={(value) => {
              setFrom(value)
              setError(null)
            }}
          />
          <JourneyConnector />
          <StationSelect
            id="to-station"
            name="to"
            label="To station"
            value={to}
            invalid={error?.field === "to-station"}
            onChange={(value) => {
              setTo(value)
              setError(null)
            }}
          />
        </div>

        <Field htmlFor="journey-date" label="Journey date">
          <input
            ref={dateRef}
            id="journey-date"
            name="date"
            type="date"
            required
            defaultValue={initialDate || undefined}
            aria-invalid={error?.field === "journey-date" || undefined}
            aria-describedby={
              error?.field === "journey-date" ? "search-error" : undefined
            }
            onInput={() => setError(null)}
            className={cn(controlClass, "tabular-nums scheme-light")}
          />
        </Field>

        <Field htmlFor="passengers" label="Passengers">
          <div className="relative">
            <select
              id="passengers"
              name="passengers"
              defaultValue={String(initialPassengers ?? 1)}
              className={cn(controlClass, "cursor-pointer pr-6 scheme-light")}
            >
              {[1, 2, 3, 4].map((count) => (
                <option key={count} value={count} className="bg-paper text-ink">
                  {count} {count === 1 ? "passenger" : "passengers"}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-0.5 size-4 -translate-y-1/2 text-forest-700"
            />
          </div>
        </Field>

        <div className="flex items-center bg-paper p-3 md:p-3.5">
          <button
            type="submit"
            className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-forest-800 px-5 text-[15px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none lg:w-auto lg:px-6"
          >
            Search trains
          </button>
        </div>
      </div>

      {error ? (
        <div className="border-t border-forest-900/10 bg-paper px-4 py-3 md:px-5">
          <p
            id="search-error"
            role="alert"
            className="flex items-start gap-2 text-[13.5px] font-medium text-alert"
          >
            <TriangleAlert
              className="mt-px size-4 shrink-0"
              aria-hidden="true"
            />
            {error.message}
          </p>
        </div>
      ) : null}
    </form>
  )
}

export { TripSearchForm }
