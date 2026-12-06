"use client"

import * as React from "react"
import { CreditCard, Info, Loader2 } from "lucide-react"

import { startPayment } from "@/app/payment/actions"

/** Starts the SSLCOMMERZ checkout through the server action. */
function PaymentNowButton({ bookingId }: { bookingId: string }) {
  const [pending, startTransition] = React.useTransition()
  const [error, setError] = React.useState<string | null>(null)

  function handleClick() {
    setError(null)

    startTransition(async () => {
      const result = await startPayment(bookingId)

      if (!result.ok) {
        setError(result.message)
        return
      }

      window.location.assign(result.url)
    })
  }

  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        aria-busy={pending || undefined}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-forest-800 px-5 text-[15px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-75 motion-reduce:transition-none"
      >
        {pending ? (
          <>
            <Loader2
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            Opening payment…
          </>
        ) : (
          <>
            <CreditCard className="size-4" aria-hidden="true" />
            Payment Now
          </>
        )}
      </button>

      {error ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-alert/30 bg-alert/5 px-3.5 py-3 text-[13px] leading-[1.6] font-medium text-alert"
        >
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : null}
    </div>
  )
}

export { PaymentNowButton }
