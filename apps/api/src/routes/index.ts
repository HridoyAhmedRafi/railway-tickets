import { Router } from "express";
import trainRouter from "../modules/train/train.route.ts";
import availabilityRouter from "../modules/availability/availability.route.ts";
import paymentRouter from "../modules/payment/payment.route.ts";
import userRouter from "../modules/user/user.route.ts";
import bookingRouter from "../modules/booking/booking.route.ts";
import statsRouter from "../modules/stats/stats.route.ts";
import { chatRouter } from "../modules/chat/chat.route.ts";

const router = Router();

router.use("/trains", trainRouter);
router.use("/payments", paymentRouter);
router.use("/availability", availabilityRouter);
router.use("/admin/users", userRouter);
router.use("/bookings", bookingRouter);
router.use("/stats", statsRouter);
router.use("/chat", chatRouter);

export default router;
