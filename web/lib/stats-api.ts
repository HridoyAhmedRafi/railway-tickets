import { apiRequest } from "@/lib/api-client"

type StatusCount = {
  status: string
  count: number
}

type DayPoint = {
  date: string
  bookings: number
  confirmedRevenueMinor: number
}

type Overview = {
  scope: "platform" | "operator"
  totals: {
    bookings: number
    confirmedBookings: number
    confirmedPassengers: number
    confirmedRevenueMinor: number
    currency: string
  }
  statusCounts: StatusCount[]
  last7Days: DayPoint[]
  fleet: {
    trains: number
    capacity: number
    confirmedSeats: number
    utilizationPercent: number
  }
  accounts?: {
    passenger: number
    train_operator: number
    admin: number
    total: number
  }
}

/**
 * Dashboard monitoring data, aggregated by the API. Passing `createdByUserId`
 * scopes every figure to that operator's trains.
 */
function getOverview(createdByUserId?: string): Promise<Overview> {
  const query = createdByUserId
    ? `?createdByUserId=${encodeURIComponent(createdByUserId)}`
    : ""

  return apiRequest<Overview>(`/stats/overview${query}`)
}

export { getOverview }
export type { DayPoint, Overview, StatusCount }
