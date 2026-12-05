import { Router } from "express";
import bookingController from "./booking.controller.ts";

const bookingRouter = Router();

bookingRouter.get("/count", bookingController.getBookingCount);
bookingRouter.post("/", bookingController.createBooking);

export default bookingRouter;
