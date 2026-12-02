import { apiRequest } from "@/lib/api-client"

type ApiTrain = {
  _id?: unknown
  name?: unknown
  number?: unknown
  origin?: unknown
  destination?: unknown
  departureTime?: unknown
  capacity?: unknown
  confirmedCount?: unknown
}

type OperatorTrain = {
  id: string
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  capacity: number
  confirmedCount: number
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback
}

function count(value: unknown): number {
  return Number(value) || 0
}

async function listTrainsByOperator(
  operatorUserId: string
): Promise<OperatorTrain[]> {
  const trains = await apiRequest<ApiTrain[]>(
    `/trains?operatorUserId=${encodeURIComponent(operatorUserId)}`
  )

  return trains.map((train) => ({
    id: String(train._id ?? ""),
    name: text(train.name, "Unnamed train"),
    number: text(train.number, ""),
    origin: text(train.origin, "—"),
    destination: text(train.destination, "—"),
    departureTime: text(train.departureTime, "—"),
    capacity: count(train.capacity),
    confirmedCount: count(train.confirmedCount),
  }))
}

export { listTrainsByOperator }
export type { OperatorTrain }
