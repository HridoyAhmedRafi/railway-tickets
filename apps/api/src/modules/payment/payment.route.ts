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
  const sslcz = new SSLCommerzPayment(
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
    success_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/success`,
    fail_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/fail`,
    cancel_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/cancel`,
    ipn_url: "http://localhost:3030/ipn",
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
  console.log("Payment success callback received:", req.body);

  const { tran_id, val_id } = req.body;
  const validationData = {
    val_id,
  };

  const validationResponse = await getSSLCZ().validate(validationData);
  if (
    validationResponse.status === "VALID" ||
    validationResponse.status === "VALIDATED"
  ) {
    // payment status update
  }
  res.redirect(`${process.env.CLIENT_HOST_URL}/payment/success`);
});

paymentRouter.post("/fail", (req, res) => {
  res.redirect(`${process.env.CLIENT_HOST_URL}/payment/fail`);
});

paymentRouter.post("/cancel", (req, res) => {
  res.redirect(`${process.env.CLIENT_HOST_URL}/payment/cancel`);
});
