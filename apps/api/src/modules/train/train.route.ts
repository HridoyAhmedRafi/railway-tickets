import { Router } from "express";
import trainController from "./train.controller.ts";

const trainRouter = Router();

trainRouter.get("/", trainController.getAllTrains);
trainRouter.get("/:trainId", trainController.getTrainById);
trainRouter.post("/", trainController.createTrain);
trainRouter.patch("/:trainId", trainController.updateTrain);
trainRouter.delete("/:trainId", trainController.deleteTrain);

export default trainRouter;
