import { ObjectId } from "mongodb";
import { ApiError } from "../../lib/api-error.ts";
import { trainCollection, type ITrain } from "./train.model.ts";

const loadAllTrains = async (
  filter: { operatorUserId?: string } = {}
): Promise<ITrain[]> => {
  const query: { operatorUserId?: ObjectId } = {};

  if (filter.operatorUserId) {
    if (!ObjectId.isValid(filter.operatorUserId)) {
      throw ApiError.validation("operatorUserId must be a valid id.");
    }
    query.operatorUserId = new ObjectId(filter.operatorUserId);
  }

  return trainCollection.find(query).sort({ departureTime: 1 }).toArray();
};

export default {
  loadAllTrains,
};
