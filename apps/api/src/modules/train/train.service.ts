import { trainCollection, type ITrain } from "./train.model.ts";

const loadAllTrains = async (): Promise<ITrain[]> => {
  return trainCollection.find().toArray();
};

export default {
  loadAllTrains,
};
