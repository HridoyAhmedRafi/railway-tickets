"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { Loader2, RefreshCw } from "lucide-react"

import { cn } from "@/lib/utils"

type RetryButtonProps = {
  label?: string
  className?: string
}

/**
 * Re-runs the current server component so a failed fetch gets another chance.
 * The pending state comes from the transition that wraps `router.refresh()`.
 */
function RetryButton({ label = "Try again", className }: RetryButtonProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <button
      type="button"
      onClick={() => startTransition(() => router.refresh())}
      disabled={pending}
      aria-busy={pending}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-forest-900/20 bg-paper px-3 text-[13px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70 motion-reduce:transition-none",
        className
      )}
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <RefreshCw className="size-3.5" aria-hidden="true" />
      )}
      {pending ? "Retrying…" : label}
    </button>
  )
}

export { RetryButton }
export type { RetryButtonProps }
