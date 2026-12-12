import type { Request, Response } from "express";
import { ApiError } from "../../lib/api-error.ts";
import { getRequestActor } from "../../middleware/auth.ts";
import chatService, { type ChatTurn } from "./chat.service.ts";

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_TURNS = 8;
const MAX_HISTORY_CONTENT_LENGTH = 2000;

/** Recent turns sent by the chat UI; invalid entries are dropped. */
const readHistory = (body: unknown): ChatTurn[] => {
  const value = (body as { history?: unknown } | null)?.history;

  if (value === undefined || value === null) return [];

  if (!Array.isArray(value)) {
    throw ApiError.validation("history must be an array.");
  }

  const turns: ChatTurn[] = [];

  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;

    const { role, content } = entry as { role?: unknown; content?: unknown };

    if (
      (role !== "user" && role !== "assistant") ||
      typeof content !== "string"
    ) {
      continue;
    }

    const text = content.trim();

    if (!text) continue;

    turns.push({
      role,
      content: text.slice(0, MAX_HISTORY_CONTENT_LENGTH),
    });
  }

  return turns.slice(-MAX_HISTORY_TURNS);
};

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

  const actor = getRequestActor(req);
  const history = readHistory(req.body);
  const chat = await chatService.createChat(message, actor.userId, history);
  res.status(201).send({ data: chat });
};

export default { createChat };
