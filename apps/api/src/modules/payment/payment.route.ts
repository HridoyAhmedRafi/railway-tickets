import { Router } from "express";
import paymentController from "./payment.controller.ts";

const paymentRouter = Router();
paymentRouter.get("/", paymentController.getAllPayments);

export default paymentRouter;
