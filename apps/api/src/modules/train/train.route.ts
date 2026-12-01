import { Router } from "express";

const trainRouter = Router();
import trainController from "./train.controller.ts";

trainRouter.get("/", trainController.getAllTrains);
export default trainRouter;
