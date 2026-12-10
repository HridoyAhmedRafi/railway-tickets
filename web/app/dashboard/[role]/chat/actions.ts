"use server"

import { headers } from "next/headers"

import { ApiError } from "@/lib/api-client"
import { auth } from "@/lib/auth"
import { createChat, type ChatTurn } from "@/lib/chat-api"

const MAX_HISTORY_TURNS = 8
const MAX_HISTORY_CONTENT_LENGTH = 2000

type SendChatResult =
  { ok: true; response: string } | { ok: false; message: string }

/** Browser-supplied history is untrusted: cap it and drop malformed turns. */
function sanitizeHistory(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return []

  const turns: ChatTurn[] = []

  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue

    const { role, content } = entry as { role?: unknown; content?: unknown }

    if (
      (role !== "user" && role !== "assistant") ||
      typeof content !== "string"
    ) {
      continue
    }

    const text = content.trim()
    if (!text) continue

    turns.push({
      role,
      content: text.slice(0, MAX_HISTORY_CONTENT_LENGTH),
    })
  }

  return turns.slice(-MAX_HISTORY_TURNS)
}

/** Sends one chat message to the API after confirming the user is signed in. */
async function sendChat(
  message: string,
  history: unknown = []
): Promise<SendChatResult> {
  const text = message.trim()

  if (!text) {
    return { ok: false, message: "Type a message first." }
  }

  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    return { ok: false, message: "Sign in to send a chat message." }
  }

  try {
    const chat = await createChat(
      text,
      session.user.id,
      sanitizeHistory(history)
    )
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
