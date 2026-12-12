import { apiRequest, apiRequestEnvelope } from "@/lib/api-client"

type BookingCount = { count: number }

const DEFAULT_PAGE_SIZE = 5

type PageMeta = {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

type BookingPage = {
  items: Booking[]
  meta: PageMeta
}

/** Counts the bookings owned by the signed-in account. */
async function countMyBookings(): Promise<number> {
  const result = await apiRequest<BookingCount>("/bookings/count")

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
  trainId?: unknown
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
  trainId: string
  train: { number: string; name: string }
  journey: BookingJourney
  passengers: BookingPassenger[]
  farePerPassengerMinor: number
  passengerCount: number
  totalMinor: number
  currency: string
  holdExpiresAt: string | null
  paymentGraceUntil: string | null
  paymentExpired: boolean
  createdAt: string | null
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback
}

// The API stores payment-prefixed statuses while the UI uses the documented
// short names, so normalize them once here for every booking consumer.
const statusAliases: Record<string, string> = {
  payment_confirmed: "confirmed",
  payment_cancelled: "cancelled",
  payment_expired: "expired",
}

function toStatus(value: unknown): string {
  const stored = text(value, "pending_payment")

  return statusAliases[stored] ?? stored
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
  const status = toStatus(booking.status)
  const paymentGraceUntil = dateOrNull(booking.paymentGraceUntil)
  const holdExpiresAt = dateOrNull(booking.holdExpiresAt)
  const paymentDeadline = paymentGraceUntil ?? holdExpiresAt
  // Expiry is lazy: an unpaid booking past its grace is expired even if the
  // stored status has not been rewritten yet.
  const paymentExpired =
    status === "pending_payment" &&
    paymentDeadline !== null &&
    new Date(paymentDeadline).getTime() <= Date.now()

  return {
    id: text(booking.id, ""),
    pnr: text(booking.pnr, ""),
    status,
    trainId: text(booking.trainId, ""),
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
    holdExpiresAt,
    paymentGraceUntil,
    paymentExpired,
    createdAt: dateOrNull(booking.createdAt),
  }
}

function toBookingPage(
  data: unknown,
  meta: unknown,
  fallbackPage: number,
  fallbackPageSize: number
): BookingPage {
  const rows = Array.isArray(data) ? data.map(toBooking) : []
  const payload = (meta ?? {}) as Record<string, unknown>
  const total = number(payload.total)
  const totalPages = number(payload.totalPages)

  return {
    items: rows,
    meta: {
      page: number(payload.page) || fallbackPage,
      pageSize: number(payload.pageSize) || fallbackPageSize,
      total,
      totalPages: Math.max(
        1,
        totalPages || Math.ceil(total / fallbackPageSize) || 1
      ),
    },
  }
}

/** Saves the booking as unpaid; the API owns fares, status, and the PNR. */
function createBooking(input: BookingInput): Promise<Booking> {
  return apiRequest<ApiBooking>("/bookings", {
    method: "POST",
    body: input,
  }).then(toBooking)
}

/**
 * Loads one booking for its owner. The API returns 404 when the booking does
 * not exist or belongs to somebody else.
 */
function getBooking(bookingId: string): Promise<Booking> {
  return apiRequest<ApiBooking>(
    `/bookings/${encodeURIComponent(bookingId)}`
  ).then(toBooking)
}

/** All bookings owned by the signed-in account, one page at a time. */
async function listMyBookings(
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE
): Promise<BookingPage> {
  const { data, meta } = await apiRequestEnvelope<ApiBooking[]>(
    `/bookings?page=${page}&pageSize=${pageSize}`
  )

  return toBookingPage(data, meta, page, pageSize)
}

/** Every booking stored for one train, newest first, for the admin view. */
function listTrainBookings(trainId: string): Promise<Booking[]> {
  return apiRequest<ApiBooking[]>(
    `/bookings/train/${encodeURIComponent(trainId)}`
  ).then((bookings) => (Array.isArray(bookings) ? bookings.map(toBooking) : []))
}

/**
 * Every booking the signed-in staff account may see, one page at a time.
 * Admins get the whole platform; operators get bookings on their trains.
 */
async function listAllBookings(
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE
): Promise<BookingPage> {
  const { data, meta } = await apiRequestEnvelope<ApiBooking[]>(
    `/bookings/all?page=${page}&pageSize=${pageSize}`
  )

  return toBookingPage(data, meta, page, pageSize)
}

/** The caller's current unpaid hold, or null when none is open. */
function getActiveBooking(): Promise<Booking | null> {
  return apiRequest<ApiBooking | null>("/bookings/active").then((booking) =>
    booking ? toBooking(booking) : null
  )
}

export {
  countMyBookings,
  createBooking,
  getActiveBooking,
  getBooking,
  listAllBookings,
  listMyBookings,
  listTrainBookings,
}
export type {
  Booking,
  BookingGender,
  BookingInput,
  BookingJourney,
  BookingPage,
  BookingPassenger,
  BookingPassengerInput,
  PageMeta,
}
