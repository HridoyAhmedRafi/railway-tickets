import type { Request, Response } from "express";
import { ApiError } from "../../lib/api-error.ts";
import { getRequestActor } from "../../middleware/auth.ts";
import trainService, { type TrainInput } from "./train.service.ts";

/**
 * Advertises the same 30 s freshness window the service cache uses, so a
 * browser or proxy in front of the API does not refetch on every render.
 */
const PUBLIC_CACHE_CONTROL = "public, max-age=30, stale-while-revalidate=30";

const readTrainInput = (body: unknown): TrainInput => {
  const value = (body ?? {}) as Record<string, unknown>;

  return {
    name: value.name,
    trainNumber: value.trainNumber,
    origin: value.origin,
    destination: value.destination,
    departureTime: value.departureTime,
    arrivalTime: value.arrivalTime,
    fareMinor: value.fareMinor,
    capacity: value.capacity,
    timezone: value.timezone,
  };
};

const readTrainId = (req: Request): string => {
  const value = req.params.trainId;
  const id = typeof value === "string" ? value : value?.[0];

  if (!id) {
    throw ApiError.validation("trainId is required.");
  }

  return id;
};

const getAllTrains = async (req: Request, res: Response) => {
  const origin =
    typeof req.query.origin === "string" ? req.query.origin : undefined;
  const destination =
    typeof req.query.destination === "string"
      ? req.query.destination
      : undefined;
  const date = typeof req.query.date === "string" ? req.query.date : undefined;

  const trains = await trainService.loadAllTrains({
    origin,
    destination,
    date,
  });
  res.set("Cache-Control", PUBLIC_CACHE_CONTROL).send({ data: trains });
};

/** Operator console: only the trains created by the signed-in account. */
const getMyTrains = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const trains = await trainService.loadAllTrains({
    createdByUserId: actor.userId,
  });
  // Per-account data: never cacheable, by the API or by a shared proxy.
  res.set("Cache-Control", "private, no-store").send({ data: trains });
};

const getTrainById = async (req: Request, res: Response) => {
  const train = await trainService.loadTrain(readTrainId(req));
  res.set("Cache-Control", PUBLIC_CACHE_CONTROL).send({ data: train });
};

const createTrain = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const train = await trainService.createTrain(readTrainInput(req.body), actor);
  res.status(201).send({ data: train });
};

const updateTrain = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const train = await trainService.updateTrain(
    readTrainId(req),
    readTrainInput(req.body),
    actor,
  );
  res.send({ data: train });
};

const deleteTrain = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const result = await trainService.deleteTrain(readTrainId(req), actor);
  res.send({ data: { ...result, deleted: true } });
};

export default {
  getAllTrains,
  getMyTrains,
  getTrainById,
  createTrain,
  updateTrain,
  deleteTrain,
};
