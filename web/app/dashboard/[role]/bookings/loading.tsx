import { cn } from "@/lib/utils"

const block = "rounded bg-forest-900/10"

function HeaderSkeleton() {
  return (
    <div className="max-w-2xl">
      <div className={cn(block, "h-3 w-32")} />
      <div className={cn(block, "mt-3 h-9 w-44")} />
      <div className={cn(block, "mt-4 h-4 w-full max-w-xl")} />
      <div className={cn(block, "mt-2 h-4 w-3/4 max-w-md")} />
    </div>
  )
}

function BookingRowSkeleton() {
  return (
    <div className="rounded-xl border border-forest-900/12 bg-paper p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-forest-900/10 pb-3">
        <div className="space-y-2">
          <div className={cn(block, "h-3 w-20")} />
          <div className={cn(block, "h-4 w-44")} />
        </div>
        <div className={cn(block, "h-6 w-20 rounded-full")} />
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,0.9fr)]">
        <div>
          <div className="flex items-start justify-between gap-6">
            <div className="space-y-2">
              <div className={cn(block, "h-5 w-14")} />
              <div className={cn(block, "h-3 w-24")} />
            </div>
            <div className="space-y-2">
              <div className={cn(block, "h-5 w-14")} />
              <div className={cn(block, "h-3 w-24")} />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-forest-900/10 pt-3">
            <div className={cn(block, "h-3 w-16")} />
            <div className={cn(block, "h-3 w-16")} />
            <div className={cn(block, "h-3 w-16")} />
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            <div className={cn(block, "h-6 w-28 rounded-md")} />
            <div className={cn(block, "h-6 w-32 rounded-md")} />
          </div>
        </div>

        <div className={cn(block, "h-28 rounded-lg")} />
      </div>
    </div>
  )
}

/** Shown while the bookings page streams in its data from the API. */
export default function BookingsLoading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading bookings…</span>

      <div
        aria-hidden="true"
        className="animate-pulse motion-reduce:animate-none"
      >
        <HeaderSkeleton />

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <div className={cn(block, "h-5 w-36")} />
          <div className={cn(block, "h-4 w-24")} />
        </div>

        <div className="mt-3 space-y-3">
          {Array.from({ length: 5 }, (_, index) => (
            <BookingRowSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  )
}
