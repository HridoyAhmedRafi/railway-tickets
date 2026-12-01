import express, { type Request, type Response } from "express";

const availabilityRouter = express.Router();

availabilityRouter.get("/", (req: Request, res: Response) => {
  res.send("events");
});

availabilityRouter.get("/events", (req: Request, res: Response) => {
  res.send("hello events");
});

// mount the router on an app
export default availabilityRouter;
