import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export type PaymentProvider = "sslcommerz";

export type PaymentStatus =
  | "initiated"
  | "pending"
  | "paid"
  | "failed"
  | "cancelled"
  | "refunded";

export interface IPaymentValidation {
  valId: string;
  status: string;
  amount: string;
  currency: string;
  validatedAt: Date;
}

export interface IPayment {
  _id?: ObjectId;
  bookingId: ObjectId;
  userId: ObjectId;
  provider: PaymentProvider;
  tranId: string;
  providerPaymentId: string | null;
  amountMinor: number;
  currency: string;
  status: PaymentStatus;
  gatewayUrl: string | null;
  validation: IPaymentValidation | null;
  failureReason: string | null;
  flaggedReason: string | null;
  adminNote: string | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export const paymentCollection = db.collection<IPayment>("payments");
