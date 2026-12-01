import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface IFare {
  amountMinor: number;
  currency: string;
}

export interface ICoachTemplate {
  code: string;
  rows: number;
  columns: number;
  seatCount: number;
  positionMap: string[];
}

export interface ITrain {
  _id?: ObjectId;
  name: string;
  number: string;
  trainNumber: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  timezone: string;
  fare: IFare;
  operatorUserId: ObjectId | null;
  coachTemplates: ICoachTemplate[];
  capacity: number;
  confirmedCount: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const trainCollection = db.collection<ITrain>("trains");
