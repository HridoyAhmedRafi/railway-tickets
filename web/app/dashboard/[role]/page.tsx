import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { ArrowRight, Search, Ticket, UserCog } from "lucide-react"

import { MonitoringOverview } from "@/components/dashboard/monitoring-overview"
import { auth } from "@/lib/auth"
import { ApiError } from "@/lib/api-client"
import { countMyBookings } from "@/lib/bookings-api"
import {
  dashboardPath,
  roleFromSegment,
  roleLabel,
  type Role,
} from "@/lib/roles"
import { getOverview, type Overview } from "@/lib/stats-api"

const cardClass = "rounded-xl border border-forest-900/12 bg-paper p-5"
const statValueClass =
  "mt-2 font-heading text-[32px] leading-none font-semibold text-forest-900 tabular-nums"
const statLabelClass =
  "text-[12px] font-semibold tracking-[0.1em] text-ink-muted uppercase"
const cardHintClass = "mt-2 text-[13px] leading-[1.5] text-ink-muted"
const primaryLinkClass =
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-forest-800 px-4 text-[14px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const descriptions: Record<Role, string> = {
  admin: "Platform monitoring for revenue, bookings, seats, and access.",
  train_operator:
    "Monitoring for the trains you created: bookings, revenue, and seat utilization.",
  passenger: "Your bookings and travel shortcuts.",
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

function OverviewError({ message }: { message: string }) {
  return (
    <section
      role="alert"
      className="mt-8 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4 dark:border-red-400/30 dark:bg-red-950/40"
    >
      <p className="text-[14px] text-red-800 dark:text-red-200">{message}</p>
    </section>
  )
}

async function AdminOverview({ base }: { base: string }) {
  let overview: Overview | null = null
  let loadError: string | null = null

  try {
    overview = await getOverview()
  } catch (error) {
    loadError = errorMessage(
      error,
      "Platform metrics are unavailable right now."
    )
  }

  if (!overview) {
    return <OverviewError message={loadError ?? "Metrics are unavailable."} />
  }

  const accounts = overview.accounts ?? {
    passenger: 0,
    train_operator: 0,
    admin: 0,
    total: 0,
  }

  const cards: { role: Role; label: string; hint: string }[] = [
    {
      role: "passenger",
      label: "Passengers",
      hint: "Book seats and manage their own bookings.",
    },
    {
      role: "train_operator",
      label: "Train operators",
      hint: "Scoped to the trains they operate.",
    },
    {
      role: "admin",
      label: "Admins",
      hint: "Full platform access.",
    },
  ]

  return (
    <>
      <MonitoringOverview overview={overview} base={base} />

      <section aria-labelledby="accounts-heading" className="mt-8">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="accounts-heading"
            className="font-heading text-[18px] font-semibold text-forest-900"
          >
            Accounts
          </h2>
          <p className="text-[13px] text-ink-muted">
            {accounts.total} {accounts.total === 1 ? "account" : "accounts"} in
            total
          </p>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {cards.map((card) => (
            <div key={card.role} className={cardClass}>
              <p className={statLabelClass}>{card.label}</p>
              <p className={statValueClass}>{accounts[card.role]}</p>
              <p className={cardHintClass}>{card.hint}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="manage-heading" className="mt-8">
        <h2
          id="manage-heading"
          className="font-heading text-[18px] font-semibold text-forest-900"
        >
          Manage access
        </h2>

        <div className="mt-4 rounded-xl border border-forest-900/12 bg-paper">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-forest-800 text-paper">
              <UserCog className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] font-semibold text-forest-900">
                Users and roles
              </h3>
              <p className="mt-1 text-[13.5px] leading-[1.55] text-ink-muted">
                Review accounts and set each person&apos;s role to passenger,
                train operator, or admin.
              </p>
            </div>
            <Link href={`${base}/users`} className={primaryLinkClass}>
              Manage users
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}

async function OperatorOverview({
  base,
  userId,
}: {
  base: string
  userId: string | null
}) {
  if (!userId) {
    return (
      <section className="mt-8 rounded-xl border border-forest-900/15 bg-paper px-5 py-5">
        <p className="text-[14px] text-ink">
          Sign in to see the trains on your operator account.{" "}
          <Link
            href="/login"
            className="font-semibold text-forest-800 underline decoration-saffron-500 underline-offset-2 hover:text-forest-900 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
          >
            Sign in
          </Link>
        </p>
      </section>
    )
  }

  let overview: Overview | null = null
  let loadError: string | null = null

  try {
    overview = await getOverview(userId)
  } catch (error) {
    loadError = errorMessage(
      error,
      "Your operator metrics could not be loaded right now."
    )
  }

  if (!overview) {
    return <OverviewError message={loadError ?? "Metrics are unavailable."} />
  }

  return <MonitoringOverview overview={overview} base={base} />
}

async function PassengerOverview({
  base,
  userId,
}: {
  base: string
  userId: string | null
}) {
  if (!userId) {
    return (
      <section className="mt-8 rounded-xl border border-forest-900/15 bg-paper px-5 py-5">
        <p className="text-[14px] text-ink">
          Sign in to see your bookings.{" "}
          <Link
            href="/login"
            className="font-semibold text-forest-800 underline decoration-saffron-500 underline-offset-2 hover:text-forest-900 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
          >
            Sign in
          </Link>
        </p>
      </section>
    )
  }

  let bookings: number | null = null
  let loadError: string | null = null

  try {
    bookings = await countMyBookings(userId)
  } catch (error) {
    loadError = errorMessage(
      error,
      "Your bookings could not be loaded right now."
    )
  }

  return (
    <>
      <section aria-labelledby="travel-heading" className="mt-8">
        <h2
          id="travel-heading"
          className="font-heading text-[18px] font-semibold text-forest-900"
        >
          Your travel
        </h2>

        {loadError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4 dark:border-red-400/30 dark:bg-red-950/40"
          >
            <p className="text-[14px] text-red-800 dark:text-red-200">
              {loadError}
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className={cardClass}>
              <span className="grid size-9 place-items-center rounded-lg bg-forest-800 text-paper">
                <Ticket className="size-4.5" aria-hidden="true" />
              </span>
              <p className={`${statLabelClass} mt-3`}>My bookings</p>
              <p className={statValueClass}>{bookings ?? "—"}</p>
              <p className={cardHintClass}>
                Every booking made with this account.
              </p>
              <Link
                href={`${base}/bookings`}
                className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-forest-800 underline decoration-saffron-500 underline-offset-2 hover:text-forest-900 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
              >
                Open my bookings
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className={cardClass}>
              <span className="grid size-9 place-items-center rounded-lg bg-forest-800 text-paper">
                <Search className="size-4.5" aria-hidden="true" />
              </span>
              <p className={`${statLabelClass} mt-3`}>Find a train</p>
              <p className="mt-2 text-[14px] leading-[1.55] text-ink-muted">
                Search routes, compare departures, and start a booking from the
                passenger site.
              </p>
              <Link href="/" className={`${primaryLinkClass} mt-4`}>
                Search trains
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  )
}

export default async function RoleDashboardPage({
  params,
}: PageProps<"/dashboard/[role]">) {
  const { role: segment } = await params
  const role = roleFromSegment(segment)

  if (!role) notFound()

  const session = await auth.api.getSession({ headers: await headers() })
  const base = dashboardPath(role)

  return (
    <div>
      <header className="max-w-2xl">
        <p className="text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          {roleLabel(role)} console
        </p>
        <h1 className="mt-2 font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
          Dashboard
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6] text-ink-muted">
          {descriptions[role]}
        </p>
      </header>

      {role === "admin" ? (
        <AdminOverview base={base} />
      ) : role === "train_operator" ? (
        <OperatorOverview base={base} userId={session?.user.id ?? null} />
      ) : (
        <PassengerOverview base={base} userId={session?.user.id ?? null} />
      )}
    </div>
  )
}
