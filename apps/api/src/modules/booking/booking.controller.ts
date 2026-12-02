import type { Request, Response } from "express";
import { ApiError } from "../../lib/api-error.ts";
import bookingService from "./booking.service.ts";

const getBookingCount = async (req: Request, res: Response) => {
  const { userId } = req.query;

  if (typeof userId !== "string") {
    throw ApiError.validation("userId is required.");
  }

  const count = await bookingService.countForUser(userId);
  res.send({ data: { count } });
};

export default {
  getBookingCount,
};
