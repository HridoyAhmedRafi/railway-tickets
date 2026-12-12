"use client"

import Link, { useLinkStatus } from "next/link"
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

type PaginationProps = {
  basePath: string
  page: number
  totalPages: number
  label?: string
}

const itemClass =
  "relative inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-forest-900/15 px-2.5 text-[13px] font-semibold text-forest-900 tabular-nums transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const activeClass =
  "border-forest-800 bg-forest-800 text-paper hover:bg-forest-800"

const disabledClass = "pointer-events-none opacity-40"

function pageHref(basePath: string, page: number): string {
  return `${basePath}?page=${page}`
}

/**
 * Sits inside a pagination link and fades in while that page is loading, so a
 * click is acknowledged even before the route fallback appears.
 */
function PendingHint() {
  const { pending } = useLinkStatus()

  return (
    <Loader2
      aria-hidden="true"
      className={cn(
        "absolute -top-1 -right-1 size-3.5 animate-spin rounded-full bg-paper text-forest-700 transition-opacity duration-150 motion-reduce:animate-none",
        pending ? "opacity-100" : "opacity-0"
      )}
    />
  )
}

/** Always shows the first/last page plus the current page and its neighbours. */
function pageWindow(page: number, totalPages: number): (number | "gap")[] {
  const pages = new Set([1, totalPages, page - 1, page, page + 1])
  const sorted = [...pages]
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b)
  const items: (number | "gap")[] = []
  let previous = 0

  for (const value of sorted) {
    if (previous && value - previous > 1) items.push("gap")
    items.push(value)
    previous = value
  }

  return items
}

function Pagination({
  basePath,
  page,
  totalPages,
  label = "Bookings",
}: PaginationProps) {
  if (totalPages <= 1) return null

  const firstPage = page <= 1
  const lastPage = page >= totalPages

  return (
    <nav
      aria-label={`${label} pagination`}
      className="mt-5 flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-[12.5px] font-medium text-ink-muted">
        Page {page} of {totalPages}
      </p>

      <ul className="flex flex-wrap items-center gap-1.5">
        <li>
          {firstPage ? (
            <span aria-disabled="true" className={cn(itemClass, disabledClass)}>
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span className="sr-only">Previous page</span>
            </span>
          ) : (
            <Link
              href={pageHref(basePath, page - 1)}
              aria-label="Previous page"
              className={itemClass}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              <PendingHint />
            </Link>
          )}
        </li>

        {pageWindow(page, totalPages).map((entry, index) =>
          entry === "gap" ? (
            <li
              key={`gap-${index}`}
              aria-hidden="true"
              className="px-1 text-[13px] text-ink-muted"
            >
              …
            </li>
          ) : (
            <li key={entry}>
              {entry === page ? (
                <span
                  aria-current="page"
                  className={cn(itemClass, activeClass)}
                >
                  {entry}
                </span>
              ) : (
                <Link
                  href={pageHref(basePath, entry)}
                  aria-label={`Page ${entry}`}
                  className={itemClass}
                >
                  {entry}
                  <PendingHint />
                </Link>
              )}
            </li>
          )
        )}

        <li>
          {lastPage ? (
            <span aria-disabled="true" className={cn(itemClass, disabledClass)}>
              <ChevronRight className="size-4" aria-hidden="true" />
              <span className="sr-only">Next page</span>
            </span>
          ) : (
            <Link
              href={pageHref(basePath, page + 1)}
              aria-label="Next page"
              className={itemClass}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
              <PendingHint />
            </Link>
          )}
        </li>
      </ul>
    </nav>
  )
}

export { Pagination }
export type { PaginationProps }
