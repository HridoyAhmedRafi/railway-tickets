import { apiRequest } from "@/lib/api-client"

type BookingCount = { count: number }

/** Counts the bookings owned by one account, via the bookings API. */
async function countMyBookings(userId: string): Promise<number> {
  const result = await apiRequest<BookingCount>(
    `/bookings/count?userId=${encodeURIComponent(userId)}`
  )

  return result.count
}

export { countMyBookings }
