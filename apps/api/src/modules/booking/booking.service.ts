import { ObjectId } from "mongodb";
import { ApiError } from "../../lib/api-error.ts";
import { bookingCollection } from "./booking.model.ts";

const countForUser = async (userId: string): Promise<number> => {
  if (!ObjectId.isValid(userId)) {
    throw ApiError.validation("userId must be a valid id.");
  }

  return bookingCollection.countDocuments({ userId: new ObjectId(userId) });
};

export default {
  countForUser,
};
