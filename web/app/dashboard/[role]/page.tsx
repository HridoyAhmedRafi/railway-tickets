import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { ArrowRight, Search, Ticket, TrainFront, UserCog } from "lucide-react"

import { auth } from "@/lib/auth"
import { ApiError } from "@/lib/api-client"
import { countMyBookings } from "@/lib/bookings-api"
import {
  dashboardPath,
  roleFromSegment,
  roleLabel,
  type Role,
} from "@/lib/roles"
import { listCreatedTrains } from "@/lib/trains-api"
import { listUsers } from "@/lib/users-api"

const cardClass = "rounded-xl border border-forest-900/12 bg-paper p-5"
const statValueClass =
  "mt-2 font-heading text-[32px] leading-none font-semibold text-forest-900 tabular-nums"
const statLabelClass =
  "text-[12px] font-semibold tracking-[0.1em] text-ink-muted uppercase"
const cardHintClass = "mt-2 text-[13px] leading-[1.5] text-ink-muted"
const primaryLinkClass =
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-forest-800 px-4 text-[14px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const descriptions: Record<Role, string> = {
  admin: "Platform overview, accounts, and access management.",
  train_operator:
    "The trains you created, plus how much of their seating is booked.",
  passenger: "Your bookings and travel shortcuts.",
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

async function AdminOverview({ base }: { base: string }) {
  let users: Awaited<ReturnType<typeof listUsers>> = []
  let loadError: string | null = null

  try {
    users = await listUsers()
  } catch (error) {
    loadError = errorMessage(error, "Account counts are unavailable right now.")
  }

  const counts: Record<Role, number> = {
    passenger: 0,
    train_operator: 0,
    admin: 0,
  }

  for (const user of users) {
    counts[user.role] += 1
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
      <section aria-labelledby="accounts-heading" className="mt-8">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="accounts-heading"
            className="font-heading text-[18px] font-semibold text-forest-900"
          >
            Accounts
          </h2>
          {loadError ? null : (
            <p className="text-[13px] text-ink-muted">
              {users.length} {users.length === 1 ? "account" : "accounts"} in
              total
            </p>
          )}
        </div>

        {loadError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4"
          >
            <p className="text-[14px] text-red-800">{loadError}</p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {cards.map((card) => (
              <div key={card.role} className={cardClass}>
                <p className={statLabelClass}>{card.label}</p>
                <p className={statValueClass}>{counts[card.role]}</p>
                <p className={cardHintClass}>{card.hint}</p>
              </div>
            ))}
          </div>
        )}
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

  let trains: Awaited<ReturnType<typeof listCreatedTrains>> = []
  let loadError: string | null = null

  try {
    trains = await listCreatedTrains(userId)
  } catch (error) {
    loadError = errorMessage(error, "Your fleet could not be loaded right now.")
  }

  const seats = trains.reduce((total, train) => total + train.capacity, 0)
  const booked = trains.reduce(
    (total, train) => total + train.confirmedCount,
    0
  )

  return (
    <>
      <section aria-labelledby="fleet-heading" className="mt-8">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="fleet-heading"
            className="font-heading text-[18px] font-semibold text-forest-900"
          >
            Your fleet
          </h2>
          <Link
            href={`${base}/trains`}
            className="text-[13.5px] font-semibold text-forest-800 underline decoration-saffron-500 underline-offset-2 hover:text-forest-900 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
          >
            View trains
          </Link>
        </div>

        {loadError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4"
          >
            <p className="text-[14px] text-red-800">{loadError}</p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className={cardClass}>
              <p className={statLabelClass}>Trains created</p>
              <p className={statValueClass}>{trains.length}</p>
              <p className={cardHintClass}>
                Only trains added from your operator account.
              </p>
            </div>
            <div className={cardClass}>
              <p className={statLabelClass}>Seats offered</p>
              <p className={statValueClass}>{seats}</p>
              <p className={cardHintClass}>
                Total capacity across your trains.
              </p>
            </div>
            <div className={cardClass}>
              <p className={statLabelClass}>Confirmed seats</p>
              <p className={statValueClass}>{booked}</p>
              <p className={cardHintClass}>
                Current confirmed bookings on your trains.
              </p>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="train-list-heading" className="mt-8">
        <h2
          id="train-list-heading"
          className="font-heading text-[18px] font-semibold text-forest-900"
        >
          Trains you created
        </h2>

        {loadError ? null : trains.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-forest-900/20 bg-paper/60 px-5 py-10 text-center">
            <TrainFront
              className="mx-auto size-6 text-forest-700"
              aria-hidden="true"
            />
            <p className="mt-3 text-[14.5px] font-semibold text-forest-900">
              You have not added a train yet.
            </p>
            <p className="mx-auto mt-1 max-w-md text-[13.5px] leading-[1.55] text-ink-muted">
              Add a train from the Trains page. The trains you create appear
              here with their seating.
            </p>
            <Link
              href={`${base}/trains`}
              className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-forest-800 underline decoration-saffron-500 underline-offset-2 hover:text-forest-900 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
            >
              Add your first train
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-forest-900/10 rounded-xl border border-forest-900/12 bg-paper">
            {trains.map((train, index) => (
              <li
                key={train.id || `${train.number}-${index}`}
                className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-forest-900">
                    {train.name}{" "}
                    <span className="font-medium text-ink-muted">
                      {train.number}
                    </span>
                  </p>
                  <p className="text-[13px] text-ink-muted">
                    {train.origin} to {train.destination}
                  </p>
                </div>
                <div className="text-[13px] text-ink-muted sm:text-right">
                  <p className="font-semibold text-forest-900">
                    {train.departureTime} departure
                  </p>
                  <p>
                    {train.confirmedCount} of {train.capacity} seats booked
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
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
            className="mt-4 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4"
          >
            <p className="text-[14px] text-red-800">{loadError}</p>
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
