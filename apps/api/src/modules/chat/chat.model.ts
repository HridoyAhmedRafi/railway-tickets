import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface IChat {
  _id?: ObjectId;
  message: string;
  response: string;
  createdAt: Date;
}

export const chatCollection = db.collection<IChat>("chats");
