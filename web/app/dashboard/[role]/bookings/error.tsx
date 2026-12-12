"use client"

import Link from "next/link"
import { useEffect, useTransition } from "react"
import { AlertTriangle, ArrowLeft, Loader2, RefreshCw } from "lucide-react"

import { cn } from "@/lib/utils"

function digestOf(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null

  const digest = (error as { digest?: unknown }).digest

  return typeof digest === "string" && digest ? digest : null
}

const primaryButtonClass =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-forest-800 px-4 text-[13.5px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-red-50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70 motion-reduce:transition-none dark:focus-visible:ring-offset-red-950"

const secondaryButtonClass =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-forest-900/20 bg-transparent px-4 text-[13.5px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-red-50 focus-visible:outline-none motion-reduce:transition-none dark:border-red-200/30 dark:text-red-50 dark:hover:bg-red-300/10 dark:focus-visible:ring-red-300 dark:focus-visible:ring-offset-red-950"

/**
 * Catches errors thrown while rendering the bookings route. Fetch failures are
 * handled inline by the page, so this covers unexpected render/runtime errors.
 */
export default function BookingsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const [pending, startTransition] = useTransition()
  const digest = digestOf(error)

  useEffect(() => {
    console.error("Bookings route failed to render", error)
  }, [error])

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="mx-auto mt-10 max-w-xl rounded-xl border border-red-700/20 bg-red-50 px-6 py-8 text-center dark:border-red-400/30 dark:bg-red-950/40"
    >
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-red-700/10 text-red-800 dark:bg-red-300/10 dark:text-red-200">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </span>

      <h1 className="mt-4 font-heading text-[22px] leading-tight font-semibold tracking-[-0.01em] text-forest-900">
        Bookings couldn&apos;t be loaded
      </h1>

      <p className="mx-auto mt-2 max-w-md text-[14px] leading-[1.6] text-ink-muted">
        Something went wrong while loading this page. This is usually temporary
        — try again, or head back to your dashboard.
      </p>

      {digest ? (
        <p className="mt-2 font-mono text-[11.5px] text-ink-muted">
          Reference: {digest}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => startTransition(() => retry())}
          disabled={pending}
          aria-busy={pending}
          className={cn(primaryButtonClass, "border border-transparent")}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="size-4" aria-hidden="true" />
          )}
          {pending ? "Retrying…" : "Try again"}
        </button>

        <Link href="/dashboard" className={secondaryButtonClass}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to dashboard
        </Link>
      </div>
    </div>
  )
}
