"use server"

import { headers } from "next/headers"

import { ApiError } from "@/lib/api-client"
import { auth } from "@/lib/auth"
import { createChat } from "@/lib/chat-api"

type SendChatResult =
  { ok: true; response: string } | { ok: false; message: string }

/** Sends one chat message to the API after confirming the user is signed in. */
async function sendChat(message: string): Promise<SendChatResult> {
  const text = message.trim()

  if (!text) {
    return { ok: false, message: "Type a message first." }
  }

  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    return { ok: false, message: "Sign in to send a chat message." }
  }

  try {
    const chat = await createChat(text)
    return { ok: true, response: chat.response }
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        ok: false,
        message:
          error.code === "API_UNAVAILABLE"
            ? "The API is not reachable. Start the API server and try again."
            : error.message,
      }
    }

    return { ok: false, message: "The message could not be sent. Try again." }
  }
}

export { sendChat }
export type { SendChatResult }
