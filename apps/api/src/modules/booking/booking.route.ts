import { Router } from "express";
import bookingController from "./booking.controller.ts";
import { bookingCollection } from "./booking.model.ts";

const bookingRouter = Router();

bookingRouter.get("/count", bookingController.getBookingCount);
bookingRouter.get("/active", bookingController.getActiveBooking);
bookingRouter.get("/", bookingController.listBookings);
bookingRouter.get("/train/:trainId", bookingController.listTrainBookings);
// bookingRouter.get("/aggregate", async (req, res) => {
//   const pipeline = [
//     // {
//     //   $match: {
//     //     status: "payment_confirmed",
//     //   },
//     // },
//     {
//       $addFields: {
//         convertedUserId: {
//           $toObjectId: "$userId",
//         },
//       },
//     },

//     {
//       $lookup: {
//         from: "user",
//         localField: "userId",
//         foreignField: "_id",
//         as: "user",
//       },
//     },
//   ];
//   const result = await bookingCollection.aggregate(pipeline).toArray();
//   res.send(result);
// });
bookingRouter.get("/:id", bookingController.getBooking);
bookingRouter.post("/", bookingController.createBooking);

export default bookingRouter;
