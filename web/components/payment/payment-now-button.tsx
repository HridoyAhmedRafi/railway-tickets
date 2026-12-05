"use client"

import * as React from "react"
import { CreditCard, Info } from "lucide-react"

/**
 * Placeholder checkout action. The booking and fare are real, but the
 * SSLCOMMERZ payment session is a later task, so this never takes money.
 */
function PaymentNowButton() {
  const [notice, setNotice] = React.useState(false)

  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={() => setNotice(true)}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-forest-800 px-5 text-[15px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"
      >
        <CreditCard className="size-4" aria-hidden="true" />
        Payment Now
      </button>

      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-forest-900/15 bg-paper-dim/60 px-3.5 py-3 text-[13px] leading-[1.6] text-ink"
        >
          <Info
            className="mt-0.5 size-4 shrink-0 text-forest-700"
            aria-hidden="true"
          />
          <p>
            Payment is not connected yet. Your booking stays unpaid and no money
            has been taken.
          </p>
        </div>
      ) : null}
    </div>
  )
}

export { PaymentNowButton }
