import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ChatPanel } from "@/components/dashboard/chat-panel"
import { roleFromSegment } from "@/lib/roles"

export const metadata: Metadata = {
  title: { absolute: "Chat · RTBS" },
}

export default async function ChatPage({
  params,
}: PageProps<"/dashboard/[role]/chat">) {
  const { role: segment } = await params

  if (!roleFromSegment(segment)) notFound()

  return (
    <div>
      <header className="max-w-2xl">
        <p className="text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          Assistant
        </p>
        <h1 className="mt-2 font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
          Chat
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6] text-ink-muted">
          Ask the RTBS assistant about trains, bookings, or your account. The
          conversation stays in this preview until the assistant API is
          connected.
        </p>
      </header>

      <ChatPanel />
    </div>
  )
}
