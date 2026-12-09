import { Router } from "express";
import statsController from "./stats.controller.ts";

const statsRouter = Router();

statsRouter.get("/overview", statsController.getOverview);

export default statsRouter;
