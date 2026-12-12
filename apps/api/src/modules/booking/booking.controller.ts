import type { Request, Response } from "express";
import { ApiError } from "../../lib/api-error.ts";
import { getRequestActor } from "../../middleware/auth.ts";
import bookingService, { type CreateBookingInput } from "./booking.service.ts";

const DEFAULT_PAGE_SIZE = 5;
const MAX_PAGE_SIZE = 50;

const readString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const readWholeNumber = (
  value: unknown,
  name: string,
  fallback: number,
  max?: number,
): number => {
  if (value === undefined) return fallback;

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw ApiError.validation(`${name} must be a positive whole number.`);
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw ApiError.validation(`${name} must be a positive whole number.`);
  }

  if (max !== undefined && parsed > max) {
    throw ApiError.validation(`${name} must be ${max} or less.`);
  }

  return parsed;
};

const readPaging = (query: Request["query"]) => ({
  page: readWholeNumber(query.page, "page", 1),
  pageSize: readWholeNumber(
    query.pageSize,
    "pageSize",
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
  ),
});

const sendPage = (
  res: Response,
  result: {
    bookings: unknown[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  },
) => {
  res.send({
    data: result.bookings,
    meta: {
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      totalPages: result.totalPages,
    },
  });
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
  const { page, pageSize } = readPaging(req.query);
  const result = await bookingService.listForUser(actor.userId, page, pageSize);
  sendPage(res, result);
};

const listAllBookings = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const { page, pageSize } = readPaging(req.query);
  const result = await bookingService.listForStaff(actor, page, pageSize);
  sendPage(res, result);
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
