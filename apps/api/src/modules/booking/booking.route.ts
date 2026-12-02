import { Router } from "express";
import bookingController from "./booking.controller.ts";

const bookingRouter = Router();

bookingRouter.get("/count", bookingController.getBookingCount);

export default bookingRouter;
