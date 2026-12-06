import type { Booking } from "@/lib/bookings-api"
import { formatDhakaDateTime, formatJourneyDate } from "@/lib/trip"

/** Compact summary of the passenger's open unpaid hold, shown after a gateway return. */
function UnpaidBookingCard({ booking }: { booking: Booking }) {
  const deadline = booking.paymentGraceUntil ?? booking.holdExpiresAt ?? null
  const deadlineLabel = deadline ? formatDhakaDateTime(deadline) : null

  return (
    <div className="mt-6 rounded-xl border border-forest-900/12 bg-paper-dim/40 p-4 text-left">
      <p className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
        Your unpaid booking
      </p>
      <p className="mt-1.5 text-[14px] font-semibold text-forest-900">
        {booking.train.number} {booking.train.name}
      </p>
      <p className="mt-1 text-[13px] text-ink-muted">
        {booking.journey.fromStation} <span aria-hidden="true">→</span>{" "}
        {booking.journey.toStation} ·{" "}
        {booking.journey.serviceDate
          ? formatJourneyDate(booking.journey.serviceDate)
          : "—"}
      </p>
      <p className="mt-1 text-[13px] text-ink-muted">
        PNR {booking.pnr || "—"}
        {deadlineLabel ? ` · Seats held until ${deadlineLabel}` : ""}
      </p>
    </div>
  )
}

export { UnpaidBookingCard }
