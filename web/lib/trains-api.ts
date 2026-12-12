import { apiRequest } from "@/lib/api-client"

type ApiTrain = {
  id?: unknown
  name?: unknown
  number?: unknown
  trainNumber?: unknown
  origin?: unknown
  destination?: unknown
  departureTime?: unknown
  arrivalTime?: unknown
  timezone?: unknown
  fareMinor?: unknown
  capacity?: unknown
  confirmedCount?: unknown
  operatorUserId?: unknown
  createdByUserId?: unknown
  createdByEmail?: unknown
  createdAt?: unknown
  updatedAt?: unknown
}

type Train = {
  id: string
  name: string
  number: string
  trainNumber: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  timezone: string
  fareMinor: number
  capacity: number
  confirmedCount: number
  operatorUserId: string | null
  createdByUserId: string | null
  createdByEmail: string | null
  createdAt: string | null
  updatedAt: string | null
}

type TrainInput = {
  name: string
  trainNumber: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  fareMinor: number
  capacity: number
  timezone: string
}

type TrainListFilter = {
  origin?: string
  destination?: string
  date?: string
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback
}

function count(value: unknown): number {
  return Number(value) || 0
}

function idOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null
}

function dateOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null
}

function toTrain(train: ApiTrain): Train {
  return {
    id: String(train.id ?? ""),
    name: text(train.name, "Unnamed train"),
    number: text(train.number, text(train.trainNumber, "—")),
    trainNumber: text(train.trainNumber, ""),
    origin: text(train.origin, "—"),
    destination: text(train.destination, "—"),
    departureTime: text(train.departureTime, "—"),
    arrivalTime: text(train.arrivalTime, "—"),
    timezone: text(train.timezone, "Asia/Dhaka"),
    fareMinor: count(train.fareMinor),
    capacity: count(train.capacity),
    confirmedCount: count(train.confirmedCount),
    operatorUserId: idOrNull(train.operatorUserId),
    createdByUserId: idOrNull(train.createdByUserId),
    createdByEmail: idOrNull(train.createdByEmail),
    createdAt: dateOrNull(train.createdAt),
    updatedAt: dateOrNull(train.updatedAt),
  }
}

async function listTrains(filter: TrainListFilter = {}): Promise<Train[]> {
  const params = new URLSearchParams()

  if (filter.origin) params.set("origin", filter.origin)
  if (filter.destination) params.set("destination", filter.destination)
  if (filter.date) params.set("date", filter.date)

  const query = params.size ? `?${params.toString()}` : ""
  const trains = await apiRequest<ApiTrain[]>(`/trains${query}`)

  return trains.map(toTrain)
}

/** Operator console: only the trains the signed-in account created. */
function listCreatedTrains(): Promise<Train[]> {
  return apiRequest<ApiTrain[]>("/trains/mine").then((trains) =>
    trains.map(toTrain)
  )
}

function getTrain(trainId: string): Promise<Train> {
  return apiRequest<ApiTrain>(`/trains/${encodeURIComponent(trainId)}`).then(
    toTrain
  )
}

function createTrain(input: TrainInput): Promise<Train> {
  return apiRequest<ApiTrain>("/trains", {
    method: "POST",
    body: input,
  }).then(toTrain)
}

function updateTrain(trainId: string, input: TrainInput): Promise<Train> {
  return apiRequest<ApiTrain>(`/trains/${encodeURIComponent(trainId)}`, {
    method: "PATCH",
    body: input,
  }).then(toTrain)
}

function deleteTrain(trainId: string): Promise<{ id: string }> {
  return apiRequest<{ id: string }>(`/trains/${encodeURIComponent(trainId)}`, {
    method: "DELETE",
  })
}

export {
  createTrain,
  deleteTrain,
  getTrain,
  listTrains,
  listCreatedTrains,
  updateTrain,
}
export type { Train, TrainInput, TrainListFilter }
