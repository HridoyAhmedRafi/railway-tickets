import { apiRequest } from "@/lib/api-client"

type Chat = {
  id: string
  message: string
  createdAt: string
}

/** Creates one chat message in the API. */
function createChat(message: string): Promise<Chat> {
  return apiRequest<Chat>("/chat", {
    method: "POST",
    body: { message },
  })
}

export { createChat }
export type { Chat }
