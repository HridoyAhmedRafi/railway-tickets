import type { Request, Response } from "express";
import { ApiError } from "../../lib/api-error.ts";
import trainService, {
  type TrainActor,
  type TrainInput,
} from "./train.service.ts";

const readString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

/** The web server action sends the signed-in actor with the train payload. */
const readActor = (body: unknown): TrainActor => {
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

  if (actorRole !== "admin" && actorRole !== "train_operator") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Only admins and train operators can manage trains."
    );
  }

  return { userId: id, email: address, role: actorRole };
};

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
  const operatorUserId =
    typeof req.query.operatorUserId === "string"
      ? req.query.operatorUserId
      : undefined;
  const createdByUserId =
    typeof req.query.createdByUserId === "string"
      ? req.query.createdByUserId
      : undefined;
  const origin =
    typeof req.query.origin === "string" ? req.query.origin : undefined;
  const destination =
    typeof req.query.destination === "string"
      ? req.query.destination
      : undefined;
  const date = typeof req.query.date === "string" ? req.query.date : undefined;

  const trains = await trainService.loadAllTrains({
    operatorUserId,
    createdByUserId,
    origin,
    destination,
    date,
  });
  res.send({ data: trains });
};

const getTrainById = async (req: Request, res: Response) => {
  const train = await trainService.loadTrain(readTrainId(req));
  res.send({ data: train });
};

const createTrain = async (req: Request, res: Response) => {
  const actor = readActor(req.body);
  const train = await trainService.createTrain(readTrainInput(req.body), actor);
  res.status(201).send({ data: train });
};

const updateTrain = async (req: Request, res: Response) => {
  const actor = readActor(req.body);
  const train = await trainService.updateTrain(
    readTrainId(req),
    readTrainInput(req.body),
    actor
  );
  res.send({ data: train });
};

const deleteTrain = async (req: Request, res: Response) => {
  const actor = readActor(req.body);
  const result = await trainService.deleteTrain(readTrainId(req), actor);
  res.send({ data: { ...result, deleted: true } });
};

export default {
  getAllTrains,
  getTrainById,
  createTrain,
  updateTrain,
  deleteTrain,
};
