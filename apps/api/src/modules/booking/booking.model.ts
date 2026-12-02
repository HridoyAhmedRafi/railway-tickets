import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

/** Only the fields the dashboard needs; the booking module grows with the MVP. */
export interface IBooking {
  _id?: ObjectId;
  userId: ObjectId;
  status?: string;
  createdAt?: Date;
}

export const bookingCollection = db.collection<IBooking>("bookings");
