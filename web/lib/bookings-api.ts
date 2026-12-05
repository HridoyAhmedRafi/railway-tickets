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

type ApiBooking = {
  id?: unknown
  pnr?: unknown
  status?: unknown
  totalMinor?: unknown
  currency?: unknown
  holdExpiresAt?: unknown
}

type Booking = {
  id: string
  pnr: string
  status: string
  totalMinor: number
  currency: string
  holdExpiresAt: string | null
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback
}

function toBooking(booking: ApiBooking): Booking {
  return {
    id: text(booking.id, ""),
    pnr: text(booking.pnr, ""),
    status: text(booking.status, "pending_payment"),
    totalMinor: Number(booking.totalMinor) || 0,
    currency: text(booking.currency, "BDT"),
    holdExpiresAt:
      typeof booking.holdExpiresAt === "string" ? booking.holdExpiresAt : null,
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

export { countMyBookings, createBooking }
export type {
  Booking,
  BookingActor,
  BookingGender,
  BookingInput,
  BookingPassengerInput,
}
