import type { Request, Response } from "express";
import { getRequestActor } from "../../middleware/auth.ts";
import bookingService, { type CreateBookingInput } from "./booking.service.ts";

const readString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const readBookingInput = (body: unknown): CreateBookingInput => {
  const value = (body ?? {}) as Record<string, unknown>;

  return {
    trainId: value.trainId,
    journeyDate: value.journeyDate,
    passengers: value.passengers,
  };
};

const getBookingCount = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const count = await bookingService.countForUser(actor.userId);
  res.send({ data: { count } });
};

const getActiveBooking = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const booking = await bookingService.getActiveHoldForUser(actor.userId);
  res.send({ data: booking });
};

const listBookings = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const bookings = await bookingService.listForUser(actor.userId);
  res.send({ data: bookings });
};

const listAllBookings = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const bookings = await bookingService.listForStaff(actor);
  res.send({ data: bookings });
};

const listTrainBookings = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const bookings = await bookingService.listForTrain(
    actor,
    readString(req.params.trainId),
  );
  res.send({ data: bookings });
};

const getBooking = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const booking = await bookingService.getBookingForUser(
    actor.userId,
    readString(req.params.id),
  );
  res.send({ data: booking });
};

const createBooking = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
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
  listAllBookings,
  listTrainBookings,
  getBooking,
  createBooking,
};
