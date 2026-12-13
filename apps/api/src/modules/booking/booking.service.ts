import { randomInt, randomUUID } from "node:crypto";
import { ObjectId, type Filter } from "mongodb";
import { ApiError } from "../../lib/api-error.ts";
import type { Actor } from "../../lib/actor.ts";
import { trainCollection } from "../train/train.model.ts";
import { userCollection } from "../user/user.model.ts";
import {
  GENDERS,
  bookingCollection,
  type BookingStatus,
  type Gender,
  type IBooking,
  type IBookingPassenger,
} from "./booking.model.ts";

const MAX_PASSENGERS = 4;
const MAX_FARE_MINOR = 10_000_000;
const HOLD_MINUTES = 10;
const GRACE_MINUTES = 12;
const BOOKING_CUTOFF_MINUTES = 5;
const CURRENCY = "BDT";
const PNR_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PNR_LENGTH = 10;
const PNR_ATTEMPTS = 10;
const DHAKA_OFFSET = "+06:00";

export interface CreateBookingInput {
  trainId: unknown;
  journeyDate: unknown;
  passengers: unknown;
}

export interface BookingSummary {
  id: string;
  pnr: string;
  status: BookingStatus;
  trainId: string;
  train: { number: string; name: string };
  journey: {
    fromStation: string;
    toStation: string;
    departureAt: string;
    arrivalAt: string;
    serviceDate: string;
  };
  passengers: IBookingPassenger[];
  farePerPassengerMinor: number;
  passengerCount: number;
  totalMinor: number;
  currency: "BDT";
  holdExpiresAt: string;
  paymentGraceUntil: string;
  createdAt: string;
}

export interface BookingPage {
  bookings: BookingSummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const toSummary = (doc: IBooking): BookingSummary => ({
  id: doc._id?.toString() ?? "",
  pnr: doc.pnr,
  status: doc.status,
  trainId: doc.trainId.toString(),
  train: doc.train,
  journey: {
    fromStation: doc.journey.fromStation,
    toStation: doc.journey.toStation,
    departureAt: doc.journey.departureAt.toISOString(),
    arrivalAt: doc.journey.arrivalAt.toISOString(),
    serviceDate: doc.journey.serviceDate,
  },
  passengers: doc.passengers,
  farePerPassengerMinor: doc.farePerPassengerMinor,
  passengerCount: doc.passengerCount,
  totalMinor: doc.totalMinor,
  currency: doc.currency,
  holdExpiresAt: doc.holdExpiresAt.toISOString(),
  paymentGraceUntil: doc.paymentGraceUntil.toISOString(),
  createdAt: doc.createdAt.toISOString(),
});

const parseJourneyDate = (value: unknown): string => {
  const date = text(value);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw ApiError.validation(
      "journeyDate must be a date in YYYY-MM-DD format.",
    );
  }

  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw ApiError.validation("journeyDate is not a real calendar date.");
  }

  return date;
};

const parsePassengers = (value: unknown): IBookingPassenger[] => {
  if (
    !Array.isArray(value) ||
    value.length < 1 ||
    value.length > MAX_PASSENGERS
  ) {
    throw ApiError.validation(
      `A booking must have between 1 and ${MAX_PASSENGERS} passengers.`,
    );
  }

  return value.map((passenger, index) => {
    const row = (passenger ?? {}) as Record<string, unknown>;
    const name = text(row.name);

    if (!name) {
      throw ApiError.validation(`passengers[${index}].name is required.`);
    }

    if (name.length > 100) {
      throw ApiError.validation(
        `passengers[${index}].name must be 100 characters or fewer.`,
      );
    }

    const age = Number(row.age);

    if (!Number.isInteger(age) || age < 1 || age > 120) {
      throw ApiError.validation(
        `passengers[${index}].age must be a whole number from 1 to 120.`,
      );
    }

    const gender = text(row.gender);

    if (!(GENDERS as readonly string[]).includes(gender)) {
      throw ApiError.validation(
        `passengers[${index}].gender must be male, female, or other.`,
      );
    }

    return {
      passengerId: randomUUID(),
      name,
      age,
      gender: gender as Gender,
    };
  });
};

/** Bangladesh has no daylight saving, so +06:00 is stable for the MVP. */
const instantAt = (date: string, time: string): Date | null => {
  if (!/^\d{1,2}:\d{2}$/.test(time)) return null;

  const [hours, minutes] = time.split(":").map(Number);

  if (hours > 23 || minutes > 59) return null;

  const padded = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const value = new Date(`${date}T${padded}:00${DHAKA_OFFSET}`);

  return Number.isNaN(value.getTime()) ? null : value;
};

const allocatePnr = async (): Promise<string> => {
  for (let attempt = 0; attempt < PNR_ATTEMPTS; attempt += 1) {
    const pnr = Array.from({ length: PNR_LENGTH }, () =>
      PNR_ALPHABET.charAt(randomInt(PNR_ALPHABET.length)),
    ).join("");

    const clash = await bookingCollection.findOne(
      { pnr },
      { projection: { _id: 1 } },
    );

    if (!clash) return pnr;
  }

  throw new ApiError(
    500,
    "INTERNAL_ERROR",
    "Could not allocate a booking reference.",
  );
};

/** One unpaid booking at most, while its 12-minute payment grace is open. */
const findActiveHold = (
  userId: ObjectId,
  now: Date = new Date(),
): Promise<IBooking | null> =>
  bookingCollection.findOne({
    userId,
    status: "pending_payment",
    paymentGraceUntil: { $gt: now },
  });

const loadPassengerActor = async (actor: Actor): Promise<ObjectId> => {
  if (!ObjectId.isValid(actor.userId)) {
    throw new ApiError(
      401,
      "UNAUTHENTICATED",
      "Your session is no longer valid. Sign in again.",
    );
  }

  const userId = new ObjectId(actor.userId);
  const user = await userCollection.findOne(
    { _id: userId },
    { projection: { role: 1 } },
  );

  if (!user) {
    throw ApiError.notFound("That account could not be found.");
  }

  // Legacy accounts have no role; they are passengers.
  const role = typeof user.role === "string" ? user.role : "passenger";

  if (role !== "passenger") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Only passengers can create bookings.",
    );
  }

  return userId;
};

const createBooking = async (
  actor: Actor,
  input: CreateBookingInput,
): Promise<BookingSummary> => {
  const userId = await loadPassengerActor(actor);

  const trainId = text(input.trainId);

  if (!ObjectId.isValid(trainId)) {
    throw ApiError.validation("trainId must be a valid id.");
  }

  const train = await trainCollection.findOne({ _id: new ObjectId(trainId) });

  if (!train) {
    throw ApiError.notFound("That train could not be found.");
  }

  const journeyDate = parseJourneyDate(input.journeyDate);
  const passengers = parsePassengers(input.passengers);

  const departureAt = instantAt(journeyDate, train.departureTime);
  const arrivalAt = instantAt(journeyDate, train.arrivalTime);

  if (!departureAt || !arrivalAt) {
    throw ApiError.conflict("This train's schedule is incomplete.");
  }

  // Overnight trains arrive on the following service day.
  if (arrivalAt.getTime() <= departureAt.getTime()) {
    arrivalAt.setUTCDate(arrivalAt.getUTCDate() + 1);
  }

  const now = new Date();
  const cutoff = departureAt.getTime() - BOOKING_CUTOFF_MINUTES * 60_000;

  if (now.getTime() >= cutoff) {
    throw new ApiError(
      409,
      "BOOKING_CLOSED",
      `Booking closes ${BOOKING_CUTOFF_MINUTES} minutes before departure. Choose another train or journey date.`,
    );
  }

  const farePerPassengerMinor = train.fare?.amountMinor;

  if (
    !Number.isInteger(farePerPassengerMinor) ||
    farePerPassengerMinor < 1 ||
    farePerPassengerMinor > MAX_FARE_MINOR
  ) {
    throw ApiError.conflict("This train has no usable fare.");
  }

  if (train.fare?.currency !== CURRENCY) {
    throw ApiError.conflict("This train's fare is not in BDT.");
  }

  const activeHold = await findActiveHold(userId, now);

  if (activeHold) {
    throw new ApiError(
      409,
      "ACTIVE_HOLD_EXISTS",
      "You already have an active booking hold.",
    );
  }

  const passengerCount = passengers.length;
  const totalMinor = farePerPassengerMinor * passengerCount;
  const holdExpiresAt = new Date(
    Math.min(now.getTime() + HOLD_MINUTES * 60_000, departureAt.getTime()),
  );
  const paymentGraceUntil = new Date(
    Math.min(now.getTime() + GRACE_MINUTES * 60_000, departureAt.getTime()),
  );

  const doc: IBooking = {
    pnr: await allocatePnr(),
    userId,
    trainId: train._id ?? new ObjectId(trainId),
    train: {
      number: train.trainNumber || train.number,
      name: train.name,
    },
    journey: {
      fromStation: train.origin,
      toStation: train.destination,
      departureAt,
      arrivalAt,
      serviceDate: journeyDate,
    },
    passengers,
    farePerPassengerMinor,
    passengerCount,
    totalMinor,
    currency: CURRENCY,
    status: "pending_payment",
    holdExpiresAt,
    paymentGraceUntil,
    confirmedAt: null,
    cancelledAt: null,
    cancellationReason: null,
    cancelledBy: null,
    createdAt: now,
    updatedAt: now,
  };

  const result = await bookingCollection.insertOne(doc);

  return toSummary({ ...doc, _id: result.insertedId });
};

const countForUser = async (userId: string): Promise<number> => {
  if (!ObjectId.isValid(userId)) {
    throw ApiError.validation("userId must be a valid id.");
  }

  return bookingCollection.countDocuments({ userId: new ObjectId(userId) });
};

/**
 * Reads one page of bookings, newest first, plus the total row count.
 *
 * `$facet` runs the count and the page in one aggregation so the two results
 * come from the same snapshot and cost a single round trip. Against Atlas the
 * old `countDocuments` + `find` pair paid two sequential round trips (~48 ms
 * each here), which dominated the endpoint's latency.
 */
const paginate = async (
  match: Filter<IBooking>,
  page: number,
  pageSize: number,
): Promise<BookingPage> => {
  const [result] = await bookingCollection
    .aggregate<{ rows: IBooking[]; totals: { total: number }[] }>([
      { $match: match },
      {
        $facet: {
          rows: [
            { $sort: { createdAt: -1 } },
            { $skip: (page - 1) * pageSize },
            { $limit: pageSize },
          ],
          totals: [{ $count: "total" }],
        },
      },
    ])
    .toArray();

  // `totals` is empty when the match finds nothing, so total falls back to 0.
  const total = result?.totals[0]?.total ?? 0;
  const bookings = result?.rows ?? [];

  return {
    bookings: bookings.map(toSummary),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
};

/** One page of bookings owned by one account, newest first. */
const listForUser = async (
  userId: string,
  page: number,
  pageSize: number,
): Promise<BookingPage> => {
  if (!ObjectId.isValid(userId)) {
    throw ApiError.validation("userId must be a valid id.");
  }

  return paginate({ userId: new ObjectId(userId) }, page, pageSize);
};

/**
 * Every booking stored for one train, newest first. Reads the bookings
 * collection only; the train and journey snapshots live on each booking.
 */
const listForTrain = async (
  actor: Actor,
  trainId: string,
): Promise<BookingSummary[]> => {
  if (!ObjectId.isValid(trainId)) {
    throw ApiError.validation("trainId must be a valid id.");
  }

  if (actor.role !== "admin") {
    if (actor.role !== "train_operator") {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "Only admins and train operators can view train bookings.",
      );
    }

    const train = await trainCollection.findOne(
      { _id: new ObjectId(trainId) },
      { projection: { createdByUserId: 1 } },
    );

    if (!train || train.createdByUserId?.toString() !== actor.userId) {
      throw ApiError.notFound("That train could not be found.");
    }
  }

  const bookings = await bookingCollection
    .find({ trainId: new ObjectId(trainId) })
    .sort({ createdAt: -1 })
    .toArray();

  return bookings.map(toSummary);
};

/**
 * One page of the bookings an admin or operator may see, newest first. Admins
 * see the whole platform; operators see only bookings on trains they created.
 */
const listForStaff = async (
  actor: Actor,
  page: number,
  pageSize: number,
): Promise<BookingPage> => {
  let match: Filter<IBooking> = {};

  if (actor.role !== "admin") {
    if (actor.role !== "train_operator") {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "Only admins and train operators can view all bookings.",
      );
    }

    if (!ObjectId.isValid(actor.userId)) {
      throw new ApiError(
        401,
        "UNAUTHENTICATED",
        "Your session is no longer valid. Sign in again.",
      );
    }

    const trains = await trainCollection
      .find(
        { createdByUserId: new ObjectId(actor.userId) },
        { projection: { _id: 1 } },
      )
      .toArray();

    if (trains.length === 0) {
      return { bookings: [], page, pageSize, total: 0, totalPages: 1 };
    }

    match = { trainId: { $in: trains.map((train) => train._id!) } };
  }

  return paginate(match, page, pageSize);
};

/** The caller's current unpaid hold, or null when none is open. */
const getActiveHoldForUser = async (
  userId: string,
): Promise<BookingSummary | null> => {
  if (!ObjectId.isValid(userId)) {
    throw ApiError.validation("userId must be a valid id.");
  }

  const hold = await findActiveHold(new ObjectId(userId));

  return hold ? toSummary(hold) : null;
};

/**
 * Reads one booking for its owner. A missing booking and a booking owned by
 * somebody else both return 404 so ids cannot be probed.
 */
const getBookingForUser = async (
  userId: string,
  bookingId: string,
): Promise<BookingSummary> => {
  if (!ObjectId.isValid(userId)) {
    throw ApiError.validation("userId must be a valid id.");
  }

  if (!ObjectId.isValid(bookingId)) {
    throw ApiError.notFound("Booking not found.");
  }

  const booking = await bookingCollection.findOne({
    _id: new ObjectId(bookingId),
    userId: new ObjectId(userId),
  });

  if (!booking) {
    throw ApiError.notFound("Booking not found.");
  }

  return toSummary(booking);
};

export default {
  countForUser,
  createBooking,
  getActiveHoldForUser,
  getBookingForUser,
  listForStaff,
  listForTrain,
  listForUser,
};
