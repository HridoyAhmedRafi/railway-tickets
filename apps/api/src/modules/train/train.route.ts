import { Router } from "express";
import trainController from "./train.controller.ts";
import { requireActor, requireRole } from "../../middleware/auth.ts";

const trainRouter = Router();

trainRouter.get("/", trainController.getAllTrains);
trainRouter.get(
  "/mine",
  requireActor,
  requireRole("admin", "train_operator"),
  trainController.getMyTrains,
);
trainRouter.get("/:trainId", trainController.getTrainById);
trainRouter.post(
  "/",
  requireActor,
  requireRole("admin", "train_operator"),
  trainController.createTrain,
);
trainRouter.patch(
  "/:trainId",
  requireActor,
  requireRole("admin", "train_operator"),
  trainController.updateTrain,
);
trainRouter.delete(
  "/:trainId",
  requireActor,
  requireRole("admin", "train_operator"),
  trainController.deleteTrain,
);

export default trainRouter;
