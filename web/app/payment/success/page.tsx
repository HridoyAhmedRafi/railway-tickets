import type { Metadata } from "next"
import Link from "next/link"
import { CheckCircle2 } from "lucide-react"

import { PaymentResult } from "@/components/payment/payment-result"

export const metadata: Metadata = {
  title: { absolute: "Payment submitted · RTBS" },
  description:
    "SSLCOMMERZ has returned you to RTBS. We are confirming the payment with the gateway.",
}

const primaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg bg-forest-800 px-5 text-[14px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const secondaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg border border-forest-900/20 px-5 text-[14px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

export default function PaymentSuccessPage() {
  return (
    <PaymentResult
      icon={<CheckCircle2 className="size-6" aria-hidden="true" />}
      eyebrow="Payment step"
      title="Payment submitted"
      description={
        <>
          SSLCOMMERZ has returned you to RTBS. We are confirming the payment
          with the gateway — your booking is confirmed only after that
          validation succeeds.
          <span className="mt-3 block text-[13px]">
            You can safely close this page. If the payment completed, the
            booking will show as Confirmed once validation finishes.
          </span>
        </>
      }
    >
      <Link href="/" className={primaryActionClass}>
        Back to home
      </Link>
      <Link href="/search" className={secondaryActionClass}>
        Search trains
      </Link>
    </PaymentResult>
  )
}
