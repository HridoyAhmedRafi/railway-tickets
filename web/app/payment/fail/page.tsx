import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"
import { TriangleAlert } from "lucide-react"

import { PaymentResult } from "@/components/payment/payment-result"
import { UnpaidBookingCard } from "@/components/payment/unpaid-booking-card"
import { auth } from "@/lib/auth"
import { getActiveBooking, type Booking } from "@/lib/bookings-api"
import { toRole } from "@/lib/roles"

export const metadata: Metadata = {
  title: { absolute: "Payment failed · RTBS" },
  description:
    "The gateway reported that the payment attempt did not complete. Your booking stays unpaid and its seats stay held until the hold ends.",
}

const primaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg bg-forest-800 px-5 text-[14px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const secondaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg border border-forest-900/20 px-5 text-[14px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

export default async function PaymentFailPage() {
  const session = await auth.api.getSession({ headers: await headers() })

  let activeBooking: Booking | null = null

  if (session && toRole(session.user.role) === "passenger") {
    try {
      activeBooking = await getActiveBooking(session.user.id)
    } catch {
      activeBooking = null
    }
  }

  return (
    <PaymentResult
      icon={<TriangleAlert className="size-6" aria-hidden="true" />}
      eyebrow="Payment step"
      title="Payment failed"
      description={
        <>
          The gateway reported that this attempt did not complete, so no ticket
          has been issued. Your booking is still unpaid and its seats stay held
          until the hold ends.
          <span className="mt-3 block text-[13px]">
            If your bank or wallet shows a debit for this attempt, contact
            support before paying again — this page cannot confirm whether a
            payment went through.
          </span>
        </>
      }
      details={
        activeBooking ? <UnpaidBookingCard booking={activeBooking} /> : null
      }
    >
      {activeBooking ? (
        <>
          <Link
            href={`/payment/${activeBooking.id}`}
            className={primaryActionClass}
          >
            Try payment again
          </Link>
          <Link href="/" className={secondaryActionClass}>
            Back to home
          </Link>
        </>
      ) : (
        <>
          <Link href="/search" className={primaryActionClass}>
            Search trains
          </Link>
          <Link href="/" className={secondaryActionClass}>
            Back to home
          </Link>
        </>
      )}
    </PaymentResult>
  )
}
