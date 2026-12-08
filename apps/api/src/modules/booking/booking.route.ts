import { Router } from "express";
import bookingController from "./booking.controller.ts";

const bookingRouter = Router();

bookingRouter.get("/count", bookingController.getBookingCount);
bookingRouter.get("/active", bookingController.getActiveBooking);
bookingRouter.get("/", bookingController.listBookings);
bookingRouter.get("/train/:trainId", bookingController.listTrainBookings);
bookingRouter.get("/:id", bookingController.getBooking);
bookingRouter.post("/", bookingController.createBooking);

export default bookingRouter;
