import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export const BOOKING_STATUSES = [
  "pending_payment",
  "payment_confirmed",
  "payment_cancelled",
  "payment_expired",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const GENDERS = ["male", "female", "other"] as const;

export type Gender = (typeof GENDERS)[number];

export interface IBookingPassenger {
  passengerId: string;
  name: string;
  age: number;
  gender: Gender;
}

export interface IBookingJourney {
  fromStation: string;
  toStation: string;
  departureAt: Date;
  arrivalAt: Date;
  serviceDate: string;
}

export interface IBookingTrainSnapshot {
  number: string;
  name: string;
}

export interface IBooking {
  _id?: ObjectId;
  pnr: string;
  userId: ObjectId;
  trainId: ObjectId;
  train: IBookingTrainSnapshot;
  journey: IBookingJourney;
  passengers: IBookingPassenger[];
  farePerPassengerMinor: number;
  passengerCount: number;
  totalMinor: number;
  currency: "BDT";
  status: BookingStatus;
  holdExpiresAt: Date;
  paymentGraceUntil: Date;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  cancelledBy: ObjectId | "system" | null;
  createdAt: Date;
  updatedAt: Date;
}

export const bookingCollection = db.collection<IBooking>("bookings");
