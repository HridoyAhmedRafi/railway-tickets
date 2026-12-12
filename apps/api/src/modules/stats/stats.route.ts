import { Router } from "express";
import statsController from "./stats.controller.ts";
import { requireActor, requireRole } from "../../middleware/auth.ts";

const statsRouter = Router();

statsRouter.get(
  "/overview",
  requireActor,
  requireRole("admin", "train_operator"),
  statsController.getOverview,
);

export default statsRouter;
