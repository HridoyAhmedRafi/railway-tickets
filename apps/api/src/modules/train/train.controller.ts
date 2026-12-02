import type { Request, Response } from "express";
import trainService from "./train.service.ts";

const getAllTrains = async (req: Request, res: Response) => {
  const operatorUserId =
    typeof req.query.operatorUserId === "string"
      ? req.query.operatorUserId
      : undefined;

  const trains = await trainService.loadAllTrains({ operatorUserId });
  res.send({ data: trains });
};

export default {
  getAllTrains,
};
