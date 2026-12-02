import { ObjectId } from "mongodb";
import { ApiError } from "../../lib/api-error.ts";
import {
  isUserRole,
  sessionCollection,
  userCollection,
  type IUser,
  type UserRole,
} from "./user.model.ts";

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string | null;
}

export interface RoleUpdateResult {
  id: string;
  name: string;
  role: UserRole;
  changed: boolean;
  sessionsRevoked: number;
}

/** Existing accounts predate the role field, so they are passengers. */
const toRole = (value: unknown): UserRole =>
  isUserRole(value) ? value : "passenger";

const toSummary = (doc: IUser): UserSummary => ({
  id: doc._id?.toString() ?? "",
  name: doc.name?.trim() || "Unnamed account",
  email: doc.email ?? "No email on file",
  role: toRole(doc.role),
  createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : null,
});

const loadAllUsers = async (filter: { role?: string }): Promise<UserSummary[]> => {
  const query: { role?: UserRole } = {};

  if (filter.role) {
    if (!isUserRole(filter.role)) {
      throw ApiError.validation(
        "role must be passenger, train_operator, or admin."
      );
    }
    query.role = filter.role;
  }

  const docs = await userCollection
    .find(query)
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();

  return docs.map(toSummary);
};

const updateUserRole = async (
  userId: string,
  role: string
): Promise<RoleUpdateResult> => {
  if (!ObjectId.isValid(userId)) {
    throw ApiError.notFound("That account could not be found.");
  }

  if (!isUserRole(role)) {
    throw ApiError.validation("Choose one of the three approved roles.");
  }

  const targetId = new ObjectId(userId);
  const target = await userCollection.findOne(
    { _id: targetId },
    { projection: { name: 1, role: 1 } }
  );

  if (!target) {
    throw ApiError.notFound("That account no longer exists.");
  }

  const currentRole = toRole(target.role);

  if (currentRole === role) {
    return {
      id: userId,
      name: target.name?.trim() || "The account",
      role,
      changed: false,
      sessionsRevoked: 0,
    };
  }

  if (currentRole === "admin" && role !== "admin") {
    const admins = await userCollection.countDocuments({ role: "admin" });

    if (admins <= 1) {
      throw ApiError.conflict(
        "The last admin cannot be demoted. Promote another admin first."
      );
    }
  }

  await userCollection.updateOne(
    { _id: targetId },
    { $set: { role, updatedAt: new Date() } }
  );

  // BR-ROLE-09 and the demotion rule: role changes revoke active sessions.
  const sessions = await sessionCollection.deleteMany({ userId: targetId });

  return {
    id: userId,
    name: target.name?.trim() || "The account",
    role,
    changed: true,
    sessionsRevoked: sessions.deletedCount,
  };
};

export default {
  loadAllUsers,
  updateUserRole,
};
