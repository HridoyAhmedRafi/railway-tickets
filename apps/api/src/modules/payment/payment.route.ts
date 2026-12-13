/// <reference path="../../types/sslcommerz-lts.d.ts" />
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import paymentController from "./payment.controller.ts";
import SSLCommerzPayment from "sslcommerz-lts";
import "dotenv/config";
import { ApiError } from "../../lib/api-error.ts";
import {
  getRequestActor,
  requireActor,
  requireRole,
} from "../../middleware/auth.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import { paymentCollection, type IPayment } from "./payment.model.ts";

const paymentRouter = Router();
paymentRouter.get(
  "/",
  requireActor,
  requireRole("admin"),
  paymentController.getAllPayments,
);

const getSSLCZ = () => {
  return new SSLCommerzPayment(
    process.env.SSL_COMMERZ_STORE_ID,
    process.env.SSL_COMMERZ_STORE_PASSWORD,
    process.env.SSL_COMMERZ_IS_LIVE === "true",
  );
};

/**
 * `sslcommerz-lts` catches `node-fetch` failures and returns the `Error`
 * instead of throwing, so a dead gateway must be checked before reading JSON.
 */
function isNetworkError(value: unknown): value is Error {
  return value instanceof Error;
}

/** Safe, non-secret summary of a failed gateway response for logs/records. */
function gatewayFailureReason(response: unknown): string | null {
  if (!response || typeof response !== "object") return null;

  const record = response as Record<string, unknown>;
  const reason =
    record.failedreason ??
    record.failedReason ??
    record.error ??
    record.message;

  if (typeof reason === "string" && reason.trim()) {
    return reason.trim().slice(0, 300);
  }

  return typeof record.status === "string" ? `status ${record.status}` : null;
}

/** The hosted checkout URL, when the gateway accepted the request. */
function gatewayUrlOf(response: unknown): string | null {
  if (!response || typeof response !== "object") return null;

  const url = (response as { GatewayPageURL?: unknown }).GatewayPageURL;

  return typeof url === "string" && url.trim() ? url : null;
}

paymentRouter.post(
  "/init",
  requireActor,
  requireRole("passenger"),
  async (req, res) => {
    const { bookingId } = (req.body ?? {}) as { bookingId?: unknown };

    if (typeof bookingId !== "string" || !bookingId.trim()) {
      throw ApiError.validation("bookingId is required.");
    }

    const id = bookingId.trim();

    if (!ObjectId.isValid(id)) {
      throw ApiError.notFound("Booking not found.");
    }

    const booking = await bookingCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!booking) {
      throw ApiError.notFound("Booking not found.");
    }

    const actor = getRequestActor(req);

    // Hide other passengers' bookings instead of confirming that they exist.
    if (booking.userId.toString() !== actor.userId) {
      throw ApiError.notFound("Booking not found.");
    }

    if (
      booking.status !== "pending_payment" ||
      booking.paymentGraceUntil.getTime() <= Date.now()
    ) {
      throw new ApiError(
        409,
        "BOOKING_NOT_PAYABLE",
        "This booking can no longer be paid.",
      );
    }

    const paidPayment = await paymentCollection.findOne({
      bookingId: booking._id,
      status: "paid",
    });

    if (paidPayment) {
      throw new ApiError(
        409,
        "PAYMENT_ALREADY_SUCCEEDED",
        "This booking is already paid.",
      );
    }

    // The amount is read from the stored booking, never from the client.
    const tranId = `RTBS-${booking.trainId.toString().slice(-6)}-${Date.now().toString(36)}-${randomUUID()}`;

    const data = {
      total_amount: booking.totalMinor / 100,
      currency: "BDT",
      tran_id: tranId,
      value_a: id,
      success_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/success`,
      fail_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/fail`,
      cancel_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/cancel`,
      ipn_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/ipn`,
      shipping_method: "Courier",
      product_name: "Computer.",
      product_category: "Electronic",
      product_profile: "general",
      cus_name: "Customer Name",
      cus_email: "customer@example.com",
      cus_add1: "Dhaka",
      cus_add2: "Dhaka",
      cus_city: "Dhaka",
      cus_state: "Dhaka",
      cus_postcode: "1000",
      cus_country: "Bangladesh",
      cus_phone: "01711111111",
      cus_fax: "01711111111",
      ship_name: "Customer Name",
      ship_add1: "Dhaka",
      ship_add2: "Dhaka",
      ship_city: "Dhaka",
      ship_state: "Dhaka",
      ship_postcode: 1000,
      ship_country: "Bangladesh",
    };

    const now = new Date();

    // Persist the attempt before calling the gateway so the transaction id is
    // recorded even if the checkout never completes.
    const payment: IPayment = {
      bookingId: booking._id,
      userId: booking.userId,
      provider: "sslcommerz",
      tranId,
      providerPaymentId: null,
      amountMinor: booking.totalMinor,
      currency: booking.currency,
      status: "initiated",
      gatewayUrl: null,
      validation: null,
      failureReason: null,
      flaggedReason: null,
      adminNote: null,
      paidAt: null,
      createdAt: now,
      updatedAt: now,
    };

    await paymentCollection.insertOne(payment);

    let apiResponse: unknown;

    try {
      apiResponse = await getSSLCZ().init(data);
    } catch (error) {
      console.error("Payment gateway init failed:", error);
      await paymentCollection.updateOne(
        { tranId },
        {
          $set: {
            status: "failed",
            failureReason: "Could not reach the payment gateway.",
            updatedAt: new Date(),
          },
        },
      );

      throw new ApiError(
        502,
        "PAYMENT_GATEWAY_ERROR",
        "The payment gateway could not be reached. Try again.",
      );
    }

    // The SDK returns network errors instead of throwing them.
    if (isNetworkError(apiResponse)) {
      console.error("Payment gateway request failed:", apiResponse.message);

      await paymentCollection.updateOne(
        { tranId },
        {
          $set: {
            status: "failed",
            failureReason:
              `Could not reach the payment gateway: ${apiResponse.message}`.slice(
                0,
                500,
              ),
            updatedAt: new Date(),
          },
        },
      );

      throw new ApiError(
        502,
        "PAYMENT_GATEWAY_UNREACHABLE",
        "The payment gateway is unreachable right now. Please try again in a few minutes.",
      );
    }

    const gatewayUrl = gatewayUrlOf(apiResponse);

    if (!gatewayUrl) {
      const reason = gatewayFailureReason(apiResponse);

      console.error(
        "Payment gateway returned no checkout URL:",
        reason ?? "unrecognised response",
      );

      await paymentCollection.updateOne(
        { tranId },
        {
          $set: {
            status: "failed",
            failureReason: reason
              ? `Payment gateway rejected the checkout: ${reason}`
              : "The payment gateway did not return a checkout URL.",
            updatedAt: new Date(),
          },
        },
      );

      throw new ApiError(
        502,
        "PAYMENT_GATEWAY_ERROR",
        "The payment gateway could not start a checkout. Try again.",
      );
    }

    await paymentCollection.updateOne(
      { tranId },
      { $set: { gatewayUrl, updatedAt: new Date() } },
    );

    res.send({
      success: true,
      bookingId: id,
      tranId,
      totalAmount: data.total_amount,
      url: gatewayUrl,
      apiResponse,
    });
  },
);

paymentRouter.post("/success", async (req, res) => {
  const failUrl = `${process.env.CLIENT_HOST_URL}/payment/fail`;
  const { val_id } = (req.body ?? {}) as { val_id?: unknown };

  if (typeof val_id !== "string" || !val_id.trim()) {
    res.redirect(failUrl);
    return;
  }

  // The redirect payload is untrusted; only SSLCOMMERZ's validation API can
  // prove the payment. It echoes back the booking id sent as `value_a`.
  let validation: {
    status?: unknown;
    amount?: unknown;
    currency?: unknown;
    value_a?: unknown;
    tran_id?: unknown;
    bank_tran_id?: unknown;
  } | null = null;

  try {
    validation = await getSSLCZ().validate({ val_id });
  } catch {
    validation = null;
  }

  const status = validation?.status;
  const amount = validation?.amount;
  const currency = validation?.currency;
  const bookingId = validation?.value_a;

  if (
    (status !== "VALID" && status !== "VALIDATED") ||
    typeof bookingId !== "string" ||
    !ObjectId.isValid(bookingId)
  ) {
    res.redirect(failUrl);
    return;
  }

  const booking = await bookingCollection.findOne({
    _id: new ObjectId(bookingId),
  });

  if (!booking) {
    res.redirect(failUrl);
    return;
  }

  const amountMinor = Math.round(Number(amount) * 100);

  if (amountMinor !== booking.totalMinor || currency !== booking.currency) {
    res.redirect(failUrl);
    return;
  }

  // TODO: flag late/duplicate payments. For now a repeat callback is safe
  // because only `pending_payment` is changed and the payment update is
  // idempotent on `tranId`.
  const now = new Date();
  const tranId =
    typeof validation?.tran_id === "string" && validation.tran_id.trim()
      ? validation.tran_id.trim()
      : null;
  const providerPaymentId =
    typeof validation?.bank_tran_id === "string" &&
    validation.bank_tran_id.trim()
      ? validation.bank_tran_id.trim()
      : null;

  const markPaymentPaid = async () => {
    // `tran_id` is normally echoed by validation; fall back to the booking's
    // latest initiated attempt when it is missing.
    const paymentFilter = tranId
      ? { tranId }
      : { bookingId: booking._id, status: "initiated" as const };

    await paymentCollection.updateOne(paymentFilter, {
      $set: {
        status: "paid",
        providerPaymentId,
        validation: {
          valId: val_id,
          status: String(status),
          amount: String(amount),
          currency: String(currency),
          validatedAt: now,
        },
        paidAt: now,
        updatedAt: now,
      },
    });
  };

  if (booking.status === "payment_confirmed") {
    await markPaymentPaid();
    res.redirect(`${process.env.CLIENT_HOST_URL}/payment/success`);
    return;
  }

  if (booking.status !== "pending_payment") {
    res.redirect(failUrl);
    return;
  }

  const result = await bookingCollection.updateOne(
    { _id: booking._id, status: "pending_payment" },
    {
      $set: {
        status: "payment_confirmed",
        confirmedAt: now,
        updatedAt: now,
      },
    },
  );

  if (result.modifiedCount === 1) {
    await markPaymentPaid();
    res.redirect(`${process.env.CLIENT_HOST_URL}/payment/success`);
    return;
  }

  // Another writer changed the booking between the read and the update.
  const latest = await bookingCollection.findOne(
    { _id: booking._id },
    { projection: { status: 1 } },
  );

  if (latest?.status === "payment_confirmed") {
    await markPaymentPaid();
  }

  res.redirect(
    latest?.status === "payment_confirmed"
      ? `${process.env.CLIENT_HOST_URL}/payment/success`
      : failUrl,
  );
});

paymentRouter.post("/fail", async (req, res) => {
  const { tran_id } = (req.body ?? {}) as { tran_id?: unknown };
  const tranId = typeof tran_id === "string" ? tran_id.trim() : "";

  if (tranId) {
    await paymentCollection.updateOne(
      { tranId, status: { $in: ["initiated", "pending"] } },
      {
        $set: {
          status: "failed",
          failureReason: "The payment failed at the gateway.",
          updatedAt: new Date(),
        },
      },
    );
  }

  res.redirect(`${process.env.CLIENT_HOST_URL}/payment/fail`);
});

paymentRouter.post("/cancel", async (req, res) => {
  const { tran_id } = (req.body ?? {}) as { tran_id?: unknown };
  const tranId = typeof tran_id === "string" ? tran_id.trim() : "";

  if (tranId) {
    await paymentCollection.updateOne(
      { tranId, status: { $in: ["initiated", "pending"] } },
      {
        $set: {
          status: "cancelled",
          failureReason: null,
          updatedAt: new Date(),
        },
      },
    );
  }

  res.redirect(`${process.env.CLIENT_HOST_URL}/payment/cancel`);
});

paymentRouter.post("/ipn", (req, res) => {
  res.redirect(`${process.env.CLIENT_HOST_URL}/payment/ipn`);
});

export default paymentRouter;
