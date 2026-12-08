import type { Request, Response } from "express";
import { ApiError } from "../../lib/api-error.ts";
import bookingService, {
  type BookingActor,
  type CreateBookingInput,
} from "./booking.service.ts";

const readString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

/** The web action sends the signed-in passenger with the booking payload. */
const readActor = (body: unknown): BookingActor => {
  const actor = (body as { actor?: unknown } | null)?.actor;

  if (!actor || typeof actor !== "object") {
    throw ApiError.validation("actor is required.");
  }

  const { userId, email, role } = actor as {
    userId?: unknown;
    email?: unknown;
    role?: unknown;
  };

  const id = readString(userId);
  const address = readString(email).toLowerCase();
  const actorRole = readString(role);

  if (!id) {
    throw ApiError.validation("actor.userId is required.");
  }

  if (!address || !address.includes("@")) {
    throw ApiError.validation("actor.email must be a valid email address.");
  }

  if (actorRole !== "passenger") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Only passengers can create bookings.",
    );
  }

  return { userId: id, email: address, role: actorRole };
};

const readBookingInput = (body: unknown): CreateBookingInput => {
  const value = (body ?? {}) as Record<string, unknown>;

  return {
    trainId: value.trainId,
    journeyDate: value.journeyDate,
    passengers: value.passengers,
  };
};

const getBookingCount = async (req: Request, res: Response) => {
  const { userId } = req.query;

  if (typeof userId !== "string") {
    throw ApiError.validation("userId is required.");
  }

  const count = await bookingService.countForUser(userId);
  res.send({ data: { count } });
};

const getActiveBooking = async (req: Request, res: Response) => {
  const { userId } = req.query;

  if (typeof userId !== "string") {
    throw ApiError.validation("userId is required.");
  }

  const booking = await bookingService.getActiveHoldForUser(userId);
  res.send({ data: booking });
};

const listBookings = async (req: Request, res: Response) => {
  const { userId } = req.query;

  if (typeof userId !== "string") {
    throw ApiError.validation("userId is required.");
  }

  const bookings = await bookingService.listForUser(userId);
  res.send({ data: bookings });
};

const listTrainBookings = async (req: Request, res: Response) => {
  const bookings = await bookingService.listForTrain(
    readString(req.params.trainId),
  );
  res.send({ data: bookings });
};

const getBooking = async (req: Request, res: Response) => {
  const { userId } = req.query;

  if (typeof userId !== "string") {
    throw ApiError.validation("userId is required.");
  }

  const booking = await bookingService.getBookingForUser(
    userId,
    readString(req.params.id),
  );
  res.send({ data: booking });
};

const createBooking = async (req: Request, res: Response) => {
  const actor = readActor(req.body);
  const booking = await bookingService.createBooking(
    actor,
    readBookingInput(req.body),
  );
  res.status(201).send({ data: booking });
};

export default {
  getBookingCount,
  getActiveBooking,
  listBookings,
  listTrainBookings,
  getBooking,
  createBooking,
};
