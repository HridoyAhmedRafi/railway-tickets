/** Presentation helpers shared by trip search and booking. */

function parseJourneyDate(value: string | undefined | null): string | null {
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

/** The MVP allows 1–4 passengers on a booking. */
function parsePassengers(value: string | undefined | null): number {
  const requested = Number(value ?? 1)

  return Number.isInteger(requested) && requested >= 1 && requested <= 4
    ? requested
    : 1
}

function passengersLabel(count: number): string {
  return `${count} ${count === 1 ? "passenger" : "passengers"}`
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

function bdt(amountMinor: number): string {
  return `${(amountMinor / 100).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })} BDT`
}

export {
  bdt,
  durationLabel,
  formatJourneyDate,
  parseJourneyDate,
  parsePassengers,
  passengersLabel,
}
