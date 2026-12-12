import type { Request, Response } from "express";
import { getRequestActor } from "../../middleware/auth.ts";
import statsService from "./stats.service.ts";

const getOverview = async (req: Request, res: Response) => {
  const actor = getRequestActor(req);
  const overview =
    actor.role === "admin"
      ? await statsService.getOverview()
      : await statsService.getOverview(actor.userId);

  res.send({ data: overview });
};

export default { getOverview };
