import { Router } from "express";
import bookingController from "./booking.controller.ts";
import { requireActor, requireRole } from "../../middleware/auth.ts";

const bookingRouter = Router();

bookingRouter.use(requireActor);

bookingRouter.get("/count", bookingController.getBookingCount);
bookingRouter.get("/active", bookingController.getActiveBooking);
bookingRouter.get("/", bookingController.listBookings);
bookingRouter.get(
  "/all",
  requireRole("train_operator", "admin"),
  bookingController.listAllBookings,
);
bookingRouter.get(
  "/train/:trainId",
  requireRole("train_operator", "admin"),
  bookingController.listTrainBookings,
);
bookingRouter.get("/:id", bookingController.getBooking);
bookingRouter.post(
  "/",
  requireRole("passenger"),
  bookingController.createBooking,
);

export default bookingRouter;
