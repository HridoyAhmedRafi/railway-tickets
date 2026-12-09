import type { Request, Response } from "express";
import { ApiError } from "../../lib/api-error.ts";
import statsService from "./stats.service.ts";

const getOverview = async (req: Request, res: Response) => {
  const { createdByUserId } = req.query;

  if (createdByUserId !== undefined && typeof createdByUserId !== "string") {
    throw ApiError.validation("createdByUserId must be a single id.");
  }

  const overview = await statsService.getOverview(
    createdByUserId?.trim() || undefined,
  );

  res.send({ data: overview });
};

export default { getOverview };
