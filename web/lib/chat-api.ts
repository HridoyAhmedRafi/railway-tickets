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
 * Creates one chat message in the API. The API reads the signed-in account
 * from the verified request token, and recent turns are sent so short
 * follow-ups stay in context.
 */
function createChat(message: string, history: ChatTurn[] = []): Promise<Chat> {
  return apiRequest<Chat>("/chat", {
    method: "POST",
    body: { message, history },
  })
}

export { createChat }
export type { Chat, ChatTurn }
