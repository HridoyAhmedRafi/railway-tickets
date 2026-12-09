import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"
import { redirect } from "next/navigation"
import type { ReactNode } from "react"
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  RefreshCw,
  ShieldCheck,
  TrainFront,
  Users,
} from "lucide-react"

import { PaymentNowButton } from "@/components/payment/payment-now-button"
import { SiteFooter } from "@/components/shared/site-footer"
import { SiteHeader } from "@/components/shared/site-header"
import { ApiError } from "@/lib/api-client"
import { auth } from "@/lib/auth"
import { getBooking, type Booking } from "@/lib/bookings-api"
import { dashboardPath, toRole } from "@/lib/roles"
import {
  bdt,
  durationLabel,
  formatDhakaClock,
  formatDhakaDateTime,
  formatJourneyDate,
  passengersLabel,
} from "@/lib/trip"

export const metadata: Metadata = {
  title: { absolute: "Payment · RTBS" },
  description:
    "Review your unpaid booking, passengers, and fare before continuing to payment.",
}

type PaymentPageProps = {
  params: Promise<{ bookingId: string }>
}

const primaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg bg-forest-800 px-5 text-[14px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const secondaryActionClass =
  "inline-flex h-11 items-center justify-center rounded-lg border border-forest-900/20 px-5 text-[14px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const statusLabels: Record<string, string> = {
  pending_payment: "Unpaid",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  expired: "Expired",
}

const genderLabels = {
  male: "Male",
  female: "Female",
  other: "Other",
} as const

function statusLabel(status: string): string {
  return statusLabels[status] ?? status
}

function PaymentStatePanel({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode
  title: string
  description: string
  children?: ReactNode
}) {
  return (
    <div className="mt-5 rounded-2xl border border-forest-900/12 bg-paper px-6 py-14 text-center shadow-[0_18px_44px_-38px_rgba(7,33,26,0.5)]">
      <span className="mx-auto grid size-12 place-items-center rounded-xl bg-forest-800 text-paper">
        {icon}
      </span>
      <h2 className="mt-5 font-heading text-[20px] font-semibold text-forest-900">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-[52ch] text-[14px] leading-[1.65] text-ink-muted">
        {description}
      </p>
      {children ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {children}
        </div>
      ) : null}
    </div>
  )
}

export default async function PaymentPage({ params }: PaymentPageProps) {
  const { bookingId } = await params

  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    redirect(`/login?redirect=${encodeURIComponent(`/payment/${bookingId}`)}`)
  }

  const role = toRole(session.user.role)

  let booking: Booking | null = null
  let loadError: "not-found" | "unavailable" | null = null

  if (role === "passenger") {
    try {
      booking = await getBooking(bookingId, session.user.id)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        loadError = "not-found"
      } else {
        loadError = "unavailable"
      }
    }
  }

  const departureClock = booking
    ? formatDhakaClock(booking.journey.departureAt)
    : null
  const arrivalClock = booking
    ? formatDhakaClock(booking.journey.arrivalAt)
    : null
  const duration =
    departureClock && arrivalClock
      ? durationLabel(departureClock, arrivalClock)
      : null
  const paymentDeadline = booking?.paymentGraceUntil ?? booking?.holdExpiresAt
  const expiredNow = booking?.paymentExpired ?? false
  const payable = booking?.status === "pending_payment" && !expiredNow
  const holdDeadline =
    paymentDeadline && payable ? formatDhakaDateTime(paymentDeadline) : null

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />

      <main id="main" className="flex-1 bg-paper">
        <section className="bg-panel pt-8 pb-28 sm:pt-10">
          <div className="mx-auto max-w-300 px-5 sm:px-6 lg:px-8">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-[13px] text-on-panel/55"
            >
              <Link
                href="/"
                className="rounded-sm underline decoration-on-panel/25 underline-offset-4 transition-colors hover:text-on-panel focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-4 focus-visible:ring-offset-panel focus-visible:outline-none motion-reduce:transition-none"
              >
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="text-on-panel/80">
                Payment
              </span>
            </nav>

            <p className="mt-8 text-[12px] font-semibold tracking-[0.16em] text-saffron-500 uppercase">
              Payment step
            </p>

            <h1 className="mt-2 font-heading text-[clamp(2rem,5vw,3.2rem)] leading-[1.04] font-semibold tracking-[-0.03em] text-on-panel">
              Review and pay
            </h1>

            {booking ? (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-saffron-500/30 bg-saffron-500/10 px-3 py-1.5 font-mono text-[12px] font-semibold tracking-[0.08em] text-saffron-500">
                  {booking.train.number}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-on-panel/15 bg-on-panel/8 px-3 py-1.5 text-[13px] font-medium text-on-panel/75">
                  {booking.journey.fromStation}
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                  {booking.journey.toStation}
                </span>
                {booking.journey.serviceDate ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-on-panel/15 bg-on-panel/8 px-3 py-1.5 text-[13px] font-medium text-on-panel/75">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    {formatJourneyDate(booking.journey.serviceDate)}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-2 rounded-full border border-on-panel/15 bg-on-panel/8 px-3 py-1.5 text-[13px] font-medium text-on-panel/75">
                  <Users className="size-3.5" aria-hidden="true" />
                  {passengersLabel(booking.passengerCount)}
                </span>
              </div>
            ) : null}

            <p className="mt-5 max-w-[56ch] text-[15px] leading-[1.65] text-on-panel/65">
              {booking
                ? "Check the booking details below, then continue to payment. Your seats stay held while the booking is unpaid."
                : "The booking you are paying for will appear here once it can be loaded."}
            </p>
          </div>
        </section>

        <section
          aria-label="Payment"
          className="relative z-10 mx-auto -mt-16 max-w-300 scroll-mt-24 px-5 pb-20 sm:px-6 lg:px-8"
        >
          <div className="rounded-2xl border border-forest-900/12 bg-paper p-5 shadow-[0_18px_44px_-38px_rgba(7,33,26,0.5)] sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                href="/search"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg text-[13.5px] font-semibold text-forest-800 transition-colors hover:text-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to search results
              </Link>
              <span className="rounded-full bg-forest-800/8 px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-forest-800 uppercase">
                {booking
                  ? statusLabel(expiredNow ? "expired" : booking.status)
                  : "Payment"}
              </span>
            </div>

            {role !== "passenger" ? (
              <PaymentStatePanel
                icon={<TrainFront className="size-5" aria-hidden="true" />}
                title="Passenger checkout only"
                description="You are signed in with a staff account. Staff accounts use the console; sign in as a passenger to pay for a booking."
              >
                <Link href={dashboardPath(role)} className={primaryActionClass}>
                  Go to your console
                </Link>
                <Link href="/" className={secondaryActionClass}>
                  Back to home
                </Link>
              </PaymentStatePanel>
            ) : loadError === "not-found" ? (
              <PaymentStatePanel
                icon={<TrainFront className="size-5" aria-hidden="true" />}
                title="Booking not found"
                description="That booking does not exist or does not belong to your account. Go back to search to book a trip."
              >
                <Link href="/search" className={primaryActionClass}>
                  Back to search
                </Link>
                <Link href="/" className={secondaryActionClass}>
                  Back to home
                </Link>
              </PaymentStatePanel>
            ) : loadError === "unavailable" ? (
              <PaymentStatePanel
                icon={<RefreshCw className="size-5" aria-hidden="true" />}
                title="We couldn't load this booking"
                description="The booking service is unavailable right now. Your booking is saved; try again in a moment."
              >
                <Link href="/" className={secondaryActionClass}>
                  Back to home
                </Link>
              </PaymentStatePanel>
            ) : booking ? (
              <>
                {!payable ? (
                  <div
                    role="status"
                    className="mt-5 flex items-start gap-3 rounded-xl border border-forest-900/15 bg-paper-dim/60 px-4 py-3.5"
                  >
                    <ShieldCheck
                      className="mt-0.5 size-5 shrink-0 text-forest-700"
                      aria-hidden="true"
                    />
                    <p className="text-[13.5px] leading-[1.6] text-ink">
                      {booking.status === "confirmed"
                        ? "This booking is already confirmed. Payment is complete."
                        : booking.status === "cancelled"
                          ? "This booking has been cancelled and cannot be paid."
                          : "This booking has expired and cannot be paid."}
                    </p>
                  </div>
                ) : null}

                <div className="mt-5 grid gap-8 border-t border-forest-900/10 pt-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-10">
                  <div>
                    <h2 className="text-[11.5px] font-semibold tracking-[0.1em] text-ink-muted uppercase">
                      Your trip
                    </h2>

                    <p className="mt-3 font-mono text-[12px] font-semibold tracking-[0.12em] text-forest-700">
                      {booking.train.number}
                    </p>
                    <p className="mt-1 font-heading text-[24px] leading-tight font-semibold [overflow-wrap:anywhere] text-forest-900">
                      {booking.train.name}
                    </p>

                    <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3">
                      <div className="min-w-0">
                        <p className="font-heading text-[28px] leading-none font-semibold text-forest-900 tabular-nums">
                          {departureClock ?? "—"}
                        </p>
                        <p className="mt-2 text-[13.5px] font-medium [overflow-wrap:anywhere] text-ink">
                          {booking.journey.fromStation}
                        </p>
                      </div>

                      <div className="flex flex-col items-center gap-1.5 pt-1">
                        {duration ? (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold tracking-[0.06em] whitespace-nowrap text-ink-muted uppercase">
                            <Clock className="size-3" aria-hidden="true" />
                            {duration}
                          </span>
                        ) : null}
                        <span
                          aria-hidden="true"
                          className="flex items-center gap-1 text-forest-700"
                        >
                          <span className="h-px w-5 bg-forest-700/40" />
                          <ArrowRight className="size-3.5" strokeWidth={2.4} />
                          <span className="h-px w-5 bg-forest-700/40" />
                        </span>
                      </div>

                      <div className="min-w-0 text-right">
                        <p className="font-heading text-[28px] leading-none font-semibold text-forest-900 tabular-nums">
                          {arrivalClock ?? "—"}
                        </p>
                        <p className="mt-2 text-[13.5px] font-medium [overflow-wrap:anywhere] text-ink">
                          {booking.journey.toStation}
                        </p>
                      </div>
                    </div>

                    <dl className="mt-7 grid gap-x-6 gap-y-4 border-t border-forest-900/10 pt-5 sm:grid-cols-2">
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          Journey date
                        </dt>
                        <dd className="mt-1.5 text-[14px] font-medium text-forest-900">
                          {booking.journey.serviceDate
                            ? formatJourneyDate(booking.journey.serviceDate)
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          Passengers
                        </dt>
                        <dd className="mt-1.5 text-[14px] font-medium text-forest-900">
                          {passengersLabel(booking.passengerCount)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          PNR
                        </dt>
                        <dd className="mt-1.5 font-mono text-[14px] font-semibold tracking-[0.08em] text-forest-900">
                          {booking.pnr || "—"}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                          Booking ID
                        </dt>
                        <dd className="mt-1.5 font-mono text-[12.5px] font-medium break-all text-ink">
                          {booking.id}
                        </dd>
                      </div>
                    </dl>

                    <h2 className="mt-8 text-[11.5px] font-semibold tracking-[0.1em] text-ink-muted uppercase">
                      Passengers
                    </h2>

                    <ol className="mt-4 space-y-3">
                      {booking.passengers.map((passenger, index) => (
                        <li
                          key={passenger.passengerId || index}
                          className="flex items-start gap-3 rounded-xl border border-forest-900/12 bg-paper-dim/30 p-4"
                        >
                          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-forest-800/10 text-[12px] font-semibold text-forest-800">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[14.5px] font-semibold [overflow-wrap:anywhere] text-forest-900">
                              {passenger.name}
                            </p>
                            <p className="mt-0.5 text-[12.5px] text-ink-muted">
                              {passenger.age}{" "}
                              {passenger.age === 1 ? "year" : "years"} ·{" "}
                              {genderLabels[passenger.gender]}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <aside className="rounded-xl border border-forest-900/12 bg-paper-dim/40 p-5">
                    <h2 className="text-[11.5px] font-semibold tracking-[0.1em] text-ink-muted uppercase">
                      Payment summary
                    </h2>

                    <dl className="mt-4 space-y-3 text-[14px]">
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-ink-muted">Fare per passenger</dt>
                        <dd className="font-medium text-forest-900 tabular-nums">
                          {bdt(booking.farePerPassengerMinor)}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-ink-muted">
                          {passengersLabel(booking.passengerCount)}
                        </dt>
                        <dd className="font-medium text-forest-900 tabular-nums">
                          × {booking.passengerCount}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-forest-900/12 pt-4">
                      <p className="text-[13px] font-semibold text-forest-900">
                        Total
                      </p>
                      <p className="font-heading text-[22px] font-semibold text-forest-900 tabular-nums">
                        {bdt(booking.totalMinor)}
                      </p>
                    </div>

                    {payable ? (
                      <>
                        <PaymentNowButton bookingId={booking.id} />
                        {holdDeadline ? (
                          <p className="mt-4 text-[12.5px] leading-[1.6] text-ink-muted">
                            Seats are held until {holdDeadline}. Complete
                            payment before then or the booking expires.
                          </p>
                        ) : null}
                        <p className="mt-3 text-[12.5px] leading-[1.6] text-ink-muted">
                          SSLCOMMERZ is the only payment method. The booking is
                          confirmed only after the payment is validated.
                        </p>
                      </>
                    ) : (
                      <p className="mt-4 text-[12.5px] leading-[1.6] text-ink-muted">
                        Payment is not available for this booking.
                      </p>
                    )}
                  </aside>
                </div>
              </>
            ) : null}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
