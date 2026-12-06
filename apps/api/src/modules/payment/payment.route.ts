import { Router } from "express";
import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import paymentController from "./payment.controller.ts";
import SSLCommerzPayment from "sslcommerz-lts";
import "dotenv/config";
import { ApiError } from "../../lib/api-error.ts";
import { bookingCollection } from "../booking/booking.model.ts";

const paymentRouter = Router();
paymentRouter.get("/", paymentController.getAllPayments);

const getSSLCZ = () => {
  return new SSLCommerzPayment(
    process.env.SSL_COMMERZ_STORE_ID,
    process.env.SSL_COMMERZ_STORE_PASSWORD,
    process.env.SSL_COMMERZ_IS_LIVE === "true",
  );
};

export default paymentRouter;

paymentRouter.post("/init", async (req, res) => {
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

  // TODO: verify the caller owns this booking and that it is still payable.
  // The amount is read from the stored booking, never from the client.
  const tranId = `RTBS-${booking.trainId.toString().slice(-6)}-${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`;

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

  getSSLCZ()
    .init(data)
    .then((apiResponse) => {
      // Redirect the user to payment gateway
      let GatewayPageURL = apiResponse.GatewayPageURL;
      res.send({
        success: true,
        bookingId: id,
        tranId,
        totalAmount: data.total_amount,
        url: GatewayPageURL,
        apiResponse: apiResponse,
      });
      console.log("Redirecting to: ", GatewayPageURL);
    });
});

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

  // TODO: flag late/duplicate payments once the payment record exists. For
  // now a repeat callback is safe because only `pending_payment` is changed.
  const now = new Date();

  if (booking.status === "payment_confirmed") {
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
    res.redirect(`${process.env.CLIENT_HOST_URL}/payment/success`);
    return;
  }

  // Another writer changed the booking between the read and the update.
  const latest = await bookingCollection.findOne(
    { _id: booking._id },
    { projection: { status: 1 } },
  );

  res.redirect(
    latest?.status === "payment_confirmed"
      ? `${process.env.CLIENT_HOST_URL}/payment/success`
      : failUrl,
  );
});

paymentRouter.post("/fail", (req, res) => {
  res.redirect(`${process.env.CLIENT_HOST_URL}/payment/fail`);
});

paymentRouter.post("/cancel", (req, res) => {
  res.redirect(`${process.env.CLIENT_HOST_URL}/payment/cancel`);
});

paymentRouter.post("/ipn", (req, res) => {
  res.redirect(`${process.env.CLIENT_HOST_URL}/payment/ipn`);
});
