import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export const USER_ROLES = ["passenger", "train_operator", "admin"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

/**
 * Better Auth owns this collection. The API only reads the account fields and
 * writes `role`/`updatedAt`; it never touches credentials.
 */
export interface IUser {
  _id?: ObjectId;
  name?: string;
  email?: string;
  role?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export const userCollection = db.collection<IUser>("user");
export const sessionCollection = db.collection("session");
