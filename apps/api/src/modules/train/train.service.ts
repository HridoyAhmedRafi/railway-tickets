import { ObjectId, type Filter } from "mongodb";
import { ApiError } from "../../lib/api-error.ts";
import type { Actor } from "../../lib/actor.ts";
import ttlCache from "../../lib/ttl-cache.ts";
import {
  trainCollection,
  type ICoachTemplate,
  type IFare,
  type ITrain,
} from "./train.model.ts";

/**
 * Public train reads change only when staff edit the catalog, so they are
 * cached for 30 s. The same window is advertised in `Cache-Control`
 * (`train.controller.ts`) so a proxy and the API agree on freshness.
 */
const TRAIN_CACHE_TTL_MS = 30_000;
const TRAIN_CACHE_PREFIX = "trains:";

const MAX_FARE_MINOR = 10_000_000;
const MAX_CAPACITY = 1000;
const DEFAULT_TIMEZONE = "Asia/Dhaka";
const BOOKING_CUTOFF_MINUTES = 5;
const DHAKA_OFFSET = "+06:00";

export interface TrainSummary {
  id: string;
  name: string;
  number: string;
  trainNumber: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  timezone: string;
  fareMinor: number;
  fareCurrency: string;
  capacity: number;
  confirmedCount: number;
  operatorUserId: string | null;
  createdByUserId: string | null;
  createdByEmail: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface TrainInput {
  name: unknown;
  trainNumber: unknown;
  origin: unknown;
  destination: unknown;
  departureTime: unknown;
  arrivalTime: unknown;
  fareMinor: unknown;
  capacity: unknown;
  timezone?: unknown;
}

type ValidatedTrainFields = {
  name: string;
  number: string;
  trainNumber: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  timezone: string;
  fare: IFare;
  coachTemplates: ICoachTemplate[];
  capacity: number;
};

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const readText = (value: unknown, label: string, max: number): string => {
  if (typeof value !== "string") {
    throw ApiError.validation(`${label} is required.`);
  }

  const text = value.trim().replace(/\s+/g, " ");

  if (!text) {
    throw ApiError.validation(`${label} is required.`);
  }

  if (text.length > max) {
    throw ApiError.validation(`${label} must be ${max} characters or fewer.`);
  }

  return text;
};

const readTime = (value: unknown, label: string): string => {
  const text = readText(value, label, 5).padStart(5, "0");

  if (!timePattern.test(text)) {
    throw ApiError.validation(`${label} must use 24-hour HH:mm time.`);
  }

  return text;
};

const readInteger = (
  value: unknown,
  label: string,
  min: number,
  max: number
): number => {
  const number = typeof value === "number" ? value : Number(value);

  if (!Number.isInteger(number) || number < min || number > max) {
    throw ApiError.validation(
      `${label} must be a whole number between ${min} and ${max}.`
    );
  }

  return number;
};

/** One default coach keeps `capacity` equal to the sum of coach seats. */
const defaultCoachTemplates = (capacity: number): ICoachTemplate[] => {
  const columns = 4;

  return [
    {
      code: "A",
      rows: Math.ceil(capacity / columns),
      columns,
      seatCount: capacity,
      positionMap: ["window", "aisle", "aisle", "window"],
    },
  ];
};

const validateTrainInput = (input: TrainInput): ValidatedTrainFields => {
  const name = readText(input.name, "Train name", 120);
  const trainNumber = readText(input.trainNumber, "Train number", 32)
    .toUpperCase()
    .replace(/\s+/g, "-");
  const origin = readText(input.origin, "Origin station", 80);
  const destination = readText(input.destination, "Destination station", 80);

  if (origin.toLowerCase() === destination.toLowerCase()) {
    throw ApiError.validation("Destination must be different from origin.");
  }

  const departureTime = readTime(input.departureTime, "Departure time");
  const arrivalTime = readTime(input.arrivalTime, "Arrival time");
  const fareMinor = readInteger(
    input.fareMinor,
    "Fare",
    1,
    MAX_FARE_MINOR
  );
  const capacity = readInteger(input.capacity, "Total seats", 1, MAX_CAPACITY);
  const timezone =
    typeof input.timezone === "string" && input.timezone.trim()
      ? input.timezone.trim()
      : DEFAULT_TIMEZONE;

  return {
    name,
    number: trainNumber,
    trainNumber,
    origin,
    destination,
    departureTime,
    arrivalTime,
    timezone,
    fare: { amountMinor: fareMinor, currency: "BDT" },
    coachTemplates: defaultCoachTemplates(capacity),
    capacity,
  };
};

const toId = (value: string | ObjectId | null | undefined): string | null =>
  value ? value.toString() : null;

const toSummary = (doc: ITrain): TrainSummary => ({
  id: toId(doc._id) ?? "",
  name: doc.name,
  number: doc.number || doc.trainNumber,
  trainNumber: doc.trainNumber,
  origin: doc.origin,
  destination: doc.destination,
  departureTime: doc.departureTime,
  arrivalTime: doc.arrivalTime,
  timezone: doc.timezone || DEFAULT_TIMEZONE,
  fareMinor: doc.fare?.amountMinor ?? 0,
  fareCurrency: doc.fare?.currency ?? "BDT",
  capacity: doc.capacity ?? 0,
  confirmedCount: doc.confirmedCount ?? 0,
  operatorUserId: toId(doc.operatorUserId),
  createdByUserId: toId(doc.createdByUserId),
  createdByEmail: doc.createdByEmail ?? null,
  createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : null,
  updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : null,
});

const objectIdFrom = (value: string, label: string): ObjectId => {
  if (!ObjectId.isValid(value)) {
    throw ApiError.validation(`${label} must be a valid id.`);
  }

  return new ObjectId(value);
};

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Route queries match whole station names, ignoring case and outer spaces. */
const stationQuery = (value: string, label: string): RegExp => {
  const text = value.trim().replace(/\s+/g, " ");

  if (!text) {
    throw ApiError.validation(`${label} cannot be empty.`);
  }

  if (text.length > 80) {
    throw ApiError.validation(`${label} must be 80 characters or fewer.`);
  }

  return new RegExp(`^${escapeRegExp(text)}$`, "i");
};

type TrainListFilter = {
  operatorUserId?: string;
  createdByUserId?: string;
  origin?: string;
  destination?: string;
  date?: string;
};

const parseServiceDate = (value: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw ApiError.validation("date must be a date in YYYY-MM-DD format.");
  }

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw ApiError.validation("date is not a real calendar date.");
  }

  return value;
};

/** The instant booking closes: 5 minutes before the origin departure. */
const bookingCutoff = (
  serviceDate: string,
  departureTime: string
): Date | null => {
  if (!timePattern.test(departureTime)) return null;

  const departure = new Date(
    `${serviceDate}T${departureTime}:00${DHAKA_OFFSET}`
  );

  if (Number.isNaN(departure.getTime())) return null;

  return new Date(departure.getTime() - BOOKING_CUTOFF_MINUTES * 60_000);
};

/**
 * Cache key for a public train list. Actor-scoped lists (an operator's own
 * trains) are per-caller, so they are never cached or shared.
 */
const publicListCacheKey = (filter: TrainListFilter): string | null => {
  if (filter.operatorUserId || filter.createdByUserId) return null;

  const part = (value: string | undefined): string =>
    value ? value.trim().replace(/\s+/g, " ").toLowerCase() : "";

  return [
    `${TRAIN_CACHE_PREFIX}list`,
    part(filter.origin),
    part(filter.destination),
    filter.date ?? "",
  ].join(":");
};

const queryTrains = async (
  filter: TrainListFilter = {}
): Promise<TrainSummary[]> => {
  const query: Filter<ITrain> = {};

  if (filter.operatorUserId) {
    query.operatorUserId = objectIdFrom(
      filter.operatorUserId,
      "operatorUserId"
    );
  }

  if (filter.createdByUserId) {
    query.createdByUserId = objectIdFrom(
      filter.createdByUserId,
      "createdByUserId"
    );
  }

  if (filter.origin) {
    query.origin = stationQuery(filter.origin, "origin");
  }

  if (filter.destination) {
    query.destination = stationQuery(filter.destination, "destination");
  }

  const docs = await trainCollection
    .find(query)
    .sort({ departureTime: 1 })
    .limit(500)
    .toArray();

  if (!filter.date) return docs.map(toSummary);

  const serviceDate = parseServiceDate(filter.date);
  const now = Date.now();

  // Search only offers trains that can still be booked for the requested
  // service date; booking closes 5 minutes before departure.
  return docs
    .filter((doc) => {
      const cutoff = bookingCutoff(serviceDate, doc.departureTime);
      return cutoff !== null && now < cutoff.getTime();
    })
    .map(toSummary);
};

/**
 * Public list read, cached for `TRAIN_CACHE_TTL_MS`. The `date` filter depends
 * on the wall clock, so a cached page can keep a train for up to 30 s past its
 * booking cutoff — the same delay the HTTP `Cache-Control` header advertises.
 */
const loadAllTrains = async (
  filter: TrainListFilter = {}
): Promise<TrainSummary[]> => {
  const cacheKey = publicListCacheKey(filter);

  if (cacheKey) {
    const cached = ttlCache.get<TrainSummary[]>(cacheKey);

    if (cached) return cached;
  }

  const trains = await queryTrains(filter);

  if (cacheKey) ttlCache.set(cacheKey, trains, TRAIN_CACHE_TTL_MS);

  return trains;
};

const loadTrain = async (trainId: string): Promise<TrainSummary> => {
  if (!ObjectId.isValid(trainId)) {
    throw ApiError.notFound("That train could not be found.");
  }

  const cacheKey = `${TRAIN_CACHE_PREFIX}item:${trainId}`;
  const cached = ttlCache.get<TrainSummary>(cacheKey);

  if (cached) return cached;

  const train = await trainCollection.findOne({ _id: new ObjectId(trainId) });

  if (!train) {
    throw ApiError.notFound("That train could not be found.");
  }

  const summary = toSummary(train);
  ttlCache.set(cacheKey, summary, TRAIN_CACHE_TTL_MS);

  return summary;
};

const createTrain = async (
  input: TrainInput,
  actor: Actor
): Promise<TrainSummary> => {
  const actorUserId = objectIdFrom(actor.userId, "actor.userId");
  const fields = validateTrainInput(input);
  const now = new Date();

  const clash = await trainCollection.findOne(
    { trainNumber: fields.trainNumber },
    { projection: { _id: 1 } }
  );

  if (clash) {
    throw ApiError.conflict(
      `Train number ${fields.trainNumber} is already in use.`
    );
  }

  const doc: ITrain = {
    ...fields,
    // Operators own the trains they add. Admin-created trains stay unassigned
    // until an admin assigns them.
    operatorUserId: actor.role === "train_operator" ? actorUserId : null,
    createdByUserId: actorUserId,
    createdByEmail: actor.email.toLowerCase(),
    confirmedCount: 0,
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  const result = await trainCollection.insertOne(doc);

  ttlCache.clear(TRAIN_CACHE_PREFIX);

  return toSummary({ ...doc, _id: result.insertedId });
};

const assertCanManage = (train: ITrain, actor: Actor): void => {
  if (actor.role === "admin") return;

  if (actor.role !== "train_operator") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Only admins and train operators can manage trains.",
    );
  }

  const ownerId = toId(train.createdByUserId);

  if (!ownerId || ownerId !== actor.userId) {
    // Hide other operators' trains instead of confirming that they exist.
    throw ApiError.notFound("That train could not be found.");
  }
};

const updateTrain = async (
  trainId: string,
  input: TrainInput,
  actor: Actor
): Promise<TrainSummary> => {
  if (!ObjectId.isValid(trainId)) {
    throw ApiError.notFound("That train could not be found.");
  }

  const id = new ObjectId(trainId);
  const train = await trainCollection.findOne({ _id: id });

  if (!train) {
    throw ApiError.notFound("That train could not be found.");
  }

  assertCanManage(train, actor);

  const fields = validateTrainInput(input);
  const clash = await trainCollection.findOne(
    { _id: { $ne: id }, trainNumber: fields.trainNumber },
    { projection: { _id: 1 } }
  );

  if (clash) {
    throw ApiError.conflict(
      `Train number ${fields.trainNumber} is already in use.`
    );
  }

  const updatedAt = new Date();

  await trainCollection.updateOne(
    { _id: id },
    { $set: { ...fields, updatedAt } }
  );

  ttlCache.clear(TRAIN_CACHE_PREFIX);

  return toSummary({ ...train, ...fields, updatedAt });
};

const deleteTrain = async (
  trainId: string,
  actor: Actor
): Promise<{ id: string }> => {
  if (!ObjectId.isValid(trainId)) {
    throw ApiError.notFound("That train could not be found.");
  }

  const id = new ObjectId(trainId);
  const train = await trainCollection.findOne({ _id: id });

  if (!train) {
    throw ApiError.notFound("That train could not be found.");
  }

  assertCanManage(train, actor);

  if ((train.confirmedCount ?? 0) > 0) {
    throw ApiError.conflict(
      "This train has confirmed bookings, so it cannot be deleted."
    );
  }

  await trainCollection.deleteOne({ _id: id });

  ttlCache.clear(TRAIN_CACHE_PREFIX);

  return { id: trainId };
};

export default {
  loadAllTrains,
  loadTrain,
  createTrain,
  updateTrain,
  deleteTrain,
};
