import type { Request, Response } from "express";
import { ApiError } from "../../lib/api-error.ts";
import chatService from "./chat.service.ts";

const MAX_MESSAGE_LENGTH = 2000;

const createChat = async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as { message?: unknown };
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!message) {
    throw ApiError.validation("message is required.");
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    throw ApiError.validation(
      `message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
    );
  }

  const chat = await chatService.createChat(message);
  res.status(201).send({ data: chat });
};

export default { createChat };
