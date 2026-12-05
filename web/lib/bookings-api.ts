import { apiRequest } from "@/lib/api-client"

type BookingCount = { count: number }

/** Counts the bookings owned by one account, via the bookings API. */
async function countMyBookings(userId: string): Promise<number> {
  const result = await apiRequest<BookingCount>(
    `/bookings/count?userId=${encodeURIComponent(userId)}`
  )

  return result.count
}

type BookingGender = "male" | "female" | "other"

type BookingPassengerInput = {
  name: string
  age: number
  gender: BookingGender
}

type BookingInput = {
  trainId: string
  journeyDate: string
  passengers: BookingPassengerInput[]
}

type BookingActor = {
  userId: string
  email: string
  role: "passenger"
}

type ApiBookingPassenger = {
  passengerId?: unknown
  name?: unknown
  age?: unknown
  gender?: unknown
}

type ApiBooking = {
  id?: unknown
  pnr?: unknown
  status?: unknown
  train?: unknown
  journey?: unknown
  passengers?: unknown
  farePerPassengerMinor?: unknown
  passengerCount?: unknown
  totalMinor?: unknown
  currency?: unknown
  holdExpiresAt?: unknown
  paymentGraceUntil?: unknown
  createdAt?: unknown
}

type BookingPassenger = {
  passengerId: string
  name: string
  age: number
  gender: BookingGender
}

type BookingJourney = {
  fromStation: string
  toStation: string
  departureAt: string
  arrivalAt: string
  serviceDate: string
}

type Booking = {
  id: string
  pnr: string
  status: string
  train: { number: string; name: string }
  journey: BookingJourney
  passengers: BookingPassenger[]
  farePerPassengerMinor: number
  passengerCount: number
  totalMinor: number
  currency: string
  holdExpiresAt: string | null
  paymentGraceUntil: string | null
  createdAt: string | null
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback
}

function number(value: unknown): number {
  return Number(value) || 0
}

function dateOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null
}

function toGender(value: unknown): BookingGender {
  return value === "female" || value === "other" ? value : "male"
}

function toPassengers(value: unknown): BookingPassenger[] {
  if (!Array.isArray(value)) return []

  return value.map((entry) => {
    const row = (entry ?? {}) as ApiBookingPassenger

    return {
      passengerId: text(row.passengerId, ""),
      name: text(row.name, "Passenger"),
      age: number(row.age),
      gender: toGender(row.gender),
    }
  })
}

function toJourney(value: unknown): BookingJourney {
  const journey = (value ?? {}) as Record<string, unknown>

  return {
    fromStation: text(journey.fromStation, "—"),
    toStation: text(journey.toStation, "—"),
    departureAt: text(journey.departureAt, ""),
    arrivalAt: text(journey.arrivalAt, ""),
    serviceDate: text(journey.serviceDate, ""),
  }
}

function toBooking(booking: ApiBooking): Booking {
  const train = (booking.train ?? {}) as Record<string, unknown>

  return {
    id: text(booking.id, ""),
    pnr: text(booking.pnr, ""),
    status: text(booking.status, "pending_payment"),
    train: {
      number: text(train.number, "—"),
      name: text(train.name, "Unnamed train"),
    },
    journey: toJourney(booking.journey),
    passengers: toPassengers(booking.passengers),
    farePerPassengerMinor: number(booking.farePerPassengerMinor),
    passengerCount: number(booking.passengerCount),
    totalMinor: number(booking.totalMinor),
    currency: text(booking.currency, "BDT"),
    holdExpiresAt: dateOrNull(booking.holdExpiresAt),
    paymentGraceUntil: dateOrNull(booking.paymentGraceUntil),
    createdAt: dateOrNull(booking.createdAt),
  }
}

/** Saves the booking as unpaid; the API owns fares, status, and the PNR. */
function createBooking(
  input: BookingInput,
  actor: BookingActor
): Promise<Booking> {
  return apiRequest<ApiBooking>("/bookings", {
    method: "POST",
    body: { ...input, actor },
  }).then(toBooking)
}

/**
 * Loads one booking for its owner. The API returns 404 when the booking does
 * not exist or belongs to somebody else.
 */
function getBooking(bookingId: string, userId: string): Promise<Booking> {
  return apiRequest<ApiBooking>(
    `/bookings/${encodeURIComponent(bookingId)}?userId=${encodeURIComponent(userId)}`
  ).then(toBooking)
}

export { countMyBookings, createBooking, getBooking }
export type {
  Booking,
  BookingActor,
  BookingGender,
  BookingInput,
  BookingJourney,
  BookingPassenger,
  BookingPassengerInput,
}
