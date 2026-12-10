import { apiRequest } from "@/lib/api-client"

type Chat = {
  id: string
  message: string
  response: string
  createdAt: string
}

type ChatTurn = {
  role: "user" | "assistant"
  content: string
}

/**
 * Creates one chat message in the API. The signed-in account is sent so the
 * API can scope any account data in the reply to that user's role, and recent
 * turns are sent so short follow-ups stay in context.
 */
function createChat(
  message: string,
  userId: string,
  history: ChatTurn[] = []
): Promise<Chat> {
  return apiRequest<Chat>("/chat", {
    method: "POST",
    body: { message, history, actor: { userId } },
  })
}

export { createChat }
export type { Chat, ChatTurn }
