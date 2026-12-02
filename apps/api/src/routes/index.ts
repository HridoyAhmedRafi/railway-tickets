import { Router } from "express";
import trainRouter from "../modules/train/train.route.ts";
import availabilityRouter from "../modules/availability/availability.route.ts";
import paymentRouter from "../modules/payment/payment.route.ts";
import userRouter from "../modules/user/user.route.ts";
import bookingRouter from "../modules/booking/booking.route.ts";

const router = Router();

router.use("/trains", trainRouter);
router.use("/payments", paymentRouter);
router.use("/availability", availabilityRouter);
router.use("/admin/users", userRouter);
router.use("/bookings", bookingRouter);

export default router;
