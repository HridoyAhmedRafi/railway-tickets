"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { Loader2, SendHorizontal, Sparkles } from "lucide-react"

import { sendChat } from "@/app/dashboard/[role]/chat/actions"
import { ChatText } from "@/components/dashboard/chat-text"
import { cn } from "@/lib/utils"

type ChatMessage = {
  id: string
  role: "assistant" | "user"
  content: string
}

const welcomeMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I can help with trains, bookings, and your RTBS account — including your latest PNR or payment transaction ID. What would you like to know?",
}

function ChatPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage])
  const [draft, setDraft] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" })
  }, [messages, pending])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const content = draft.trim()
    if (!content || pending) return

    const userMessageId = crypto.randomUUID()
    const history = messages
      .filter((message) => message.id !== "welcome")
      .slice(-8)
      .map(({ role, content }) => ({ role, content }))

    setMessages((current) => [
      ...current,
      { id: userMessageId, role: "user", content },
    ])
    setDraft("")
    setPending(true)
    setError(null)

    try {
      const result = await sendChat(content, history)

      if (result.ok) {
        setMessages((current) => [
          ...current,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: result.response,
          },
        ])
      } else {
        setMessages((current) =>
          current.filter((message) => message.id !== userMessageId)
        )
        setDraft(content)
        setError(result.message)
      }
    } catch {
      setMessages((current) =>
        current.filter((message) => message.id !== userMessageId)
      )
      setDraft(content)
      setError("The message could not be sent. Try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="mt-8 overflow-hidden rounded-xl border border-forest-900/12 bg-paper">
      <div className="flex items-center gap-3 border-b border-forest-900/10 px-4 py-3">
        <span className="grid size-9 place-items-center rounded-lg bg-forest-800 text-paper">
          <Sparkles className="size-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-heading text-[16px] font-semibold text-forest-900">
            RTBS Assistant
          </h2>
          <p className="text-[12px] text-ink-muted">AI assistant</p>
        </div>
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
        className="flex h-[min(55vh,28rem)] flex-col gap-3 overflow-y-auto px-4 py-4"
      >
        {messages.map((message) => {
          const isUser = message.role === "user"

          return (
            <div
              key={message.id}
              className={cn("flex", isUser ? "justify-end" : "justify-start")}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-xl px-3.5 py-2.5 text-[13.5px] leading-[1.55] [overflow-wrap:anywhere]",
                  isUser
                    ? "bg-forest-800 whitespace-pre-wrap text-paper"
                    : "border border-forest-900/12 bg-paper-dim/50 text-ink"
                )}
              >
                {isUser ? (
                  message.content
                ) : (
                  <ChatText content={message.content} />
                )}
              </div>
            </div>
          )
        })}
        {pending ? (
          <div
            role="status"
            aria-label="Assistant is thinking"
            className="flex justify-start"
          >
            <p className="inline-flex items-center gap-2 rounded-xl border border-forest-900/12 bg-paper-dim/50 px-3.5 py-2.5 text-[13px] font-medium text-ink-muted">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Thinking…
            </p>
          </div>
        ) : null}
        <div ref={endRef} />
      </div>

      {error ? (
        <p
          role="alert"
          className="border-t border-forest-900/10 px-4 pt-3 text-[12.5px] font-medium text-alert"
        >
          {error}
        </p>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-forest-900/10 bg-paper-dim/30 p-3"
      >
        <label htmlFor="chat-message" className="sr-only">
          Message
        </label>
        <input
          id="chat-message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask about trains, bookings, or your latest payment"
          autoComplete="off"
          disabled={pending}
          className="h-11 min-w-0 flex-1 rounded-lg border border-forest-900/15 bg-paper px-3 text-[14px] text-ink placeholder:text-ink-muted focus-visible:border-forest-600 focus-visible:ring-2 focus-visible:ring-forest-600/30 focus-visible:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!draft.trim() || pending}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-forest-800 px-4 text-[13.5px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <SendHorizontal className="size-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {pending ? "Thinking" : "Send"}
          </span>
        </button>
      </form>
    </section>
  )
}

export { ChatPanel }
