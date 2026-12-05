/** Presentation helpers shared by trip search and booking. */

const DHAKA_OFFSET = "+06:00"
const BOOKING_CUTOFF_MINUTES = 5

/** Today's date in Bangladesh, independent of the browser's timezone. */
function dhakaToday(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date())

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? ""

  return `${part("year")}-${part("month")}-${part("day")}`
}

/** The instant booking closes: 5 minutes before the origin departure. */
function bookingCutoff(date: string, departureTime: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  if (!/^\d{1,2}:\d{2}$/.test(departureTime)) return null

  const [hours, minutes] = departureTime.split(":").map(Number)
  if (hours > 23 || minutes > 59) return null

  const padded = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
  const departureAt = new Date(`${date}T${padded}:00${DHAKA_OFFSET}`)

  if (Number.isNaN(departureAt.getTime())) return null

  return new Date(departureAt.getTime() - BOOKING_CUTOFF_MINUTES * 60_000)
}

function bookingClosed(
  date: string,
  departureTime: string,
  now: Date = new Date()
): boolean {
  const cutoff = bookingCutoff(date, departureTime)

  return cutoff ? now.getTime() >= cutoff.getTime() : false
}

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

/** Bangladesh has no daylight saving, so timestamps display in Asia/Dhaka. */
function formatDhakaClock(value: string): string | null {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null

  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Dhaka",
  }).format(date)
}

function formatDhakaDateTime(value: string): string | null {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null

  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Dhaka",
  }).format(date)
}

function bdt(amountMinor: number): string {
  return `${(amountMinor / 100).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })} BDT`
}

export {
  bdt,
  bookingClosed,
  bookingCutoff,
  dhakaToday,
  durationLabel,
  formatDhakaClock,
  formatDhakaDateTime,
  formatJourneyDate,
  parseJourneyDate,
  parsePassengers,
  passengersLabel,
}
