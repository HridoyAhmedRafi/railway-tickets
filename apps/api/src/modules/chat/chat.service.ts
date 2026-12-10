import { chatCollection, type IChat } from "./chat.model.ts";

export interface ChatSummary {
  id: string;
  message: string;
  createdAt: string;
}

const toSummary = (chat: IChat): ChatSummary => ({
  id: chat._id?.toString() ?? "",
  message: chat.message,
  createdAt: chat.createdAt.toISOString(),
});

const createChat = async (message: string): Promise<ChatSummary> => {
  const doc: IChat = {
    message,
    createdAt: new Date(),
  };

  const result = await chatCollection.insertOne(doc);

  return toSummary({ ...doc, _id: result.insertedId });
};

export default { createChat };
