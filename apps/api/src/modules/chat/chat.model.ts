import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface IChat {
  _id?: ObjectId;
  message: string;
  response: string;
  /** Set when the request came from a signed-in dashboard account. */
  userId?: ObjectId;
  role?: "passenger" | "train_operator" | "admin";
  createdAt: Date;
}

export const chatCollection = db.collection<IChat>("chats");
