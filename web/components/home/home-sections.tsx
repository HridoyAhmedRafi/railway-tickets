import Link from "next/link"
import {
  ArrowRight,
  Clock,
  CreditCard,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react"

import { dhakaToday } from "@/lib/trip"

const eyebrowClass =
  "text-[12px] font-semibold tracking-[0.16em] text-forest-700 uppercase"

const headingClass =
  "mt-2 font-heading text-[clamp(1.75rem,3.4vw,2.5rem)] leading-[1.08] font-semibold tracking-[-0.025em] text-forest-900"

const bodyClass = "mt-3 max-w-[58ch] text-[15px] leading-[1.65] text-ink-muted"

const steps = [
  {
    icon: Search,
    title: "Search your route",
    description:
      "Pick an origin, destination, journey date, and up to four passengers. We only show trains that are still open for booking.",
  },
  {
    icon: Clock,
    title: "Hold your seats",
    description:
      "Add each passenger and the seats are held for 10 minutes while you pay, with a 2-minute grace window.",
  },
  {
    icon: CreditCard,
    title: "Pay and travel",
    description:
      "Complete checkout with SSLCOMMERZ. Your PNR and journey details are emailed as soon as payment clears.",
  },
]

const routes = [
  {
    from: "Dhaka",
    to: "Chattogram",
    fromCode: "DHK",
    toCode: "CTG",
    hint: "The busiest intercity corridor",
  },
  {
    from: "Dhaka",
    to: "Cox's Bazar",
    fromCode: "DHK",
    toCode: "CXB",
    hint: "Beach route to the south",
  },
  {
    from: "Dhaka",
    to: "Rajshahi",
    fromCode: "DHK",
    toCode: "RJSH",
    hint: "Northwest towards the Padma",
  },
  {
    from: "Chattogram",
    to: "Dhaka",
    fromCode: "CTG",
    toCode: "DHK",
    hint: "Return leg to the capital",
  },
]

const features = [
  {
    icon: CreditCard,
    title: "One flat fare",
    description:
      "Every passenger pays the same BDT fare. No VAT, no service fees, and no fare classes to compare.",
  },
  {
    icon: Clock,
    title: "A real seat hold",
    description:
      "Your seats stay reserved for 10 minutes while you finish payment. The countdown is shown on the booking.",
  },
  {
    icon: ShieldCheck,
    title: "Secure checkout",
    description:
      "Payment runs through SSLCOMMERZ hosted checkout. Card and wallet credentials never reach RTBS.",
  },
  {
    icon: Mail,
    title: "Email confirmation",
    description:
      "Your booking confirmation and 10-character PNR arrive by email, ready to show when you travel.",
  },
]

function SectionHeading({
  id,
  eyebrow,
  title,
  description,
}: {
  id: string
  eyebrow: string
  title: string
  description: string
}) {
  return (
    <header className="max-w-2xl">
      <p className={eyebrowClass}>{eyebrow}</p>
      <h2 id={id} className={headingClass}>
        {title}
      </h2>
      <p className={bodyClass}>{description}</p>
    </header>
  )
}

function HowItWorks() {
  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="border-t border-forest-900/10 bg-paper"
    >
      <div className="mx-auto max-w-300 px-5 py-16 sm:px-6 sm:py-20 lg:px-8">
        <SectionHeading
          id="how-it-works-heading"
          eyebrow="How it works"
          title="From search to seat in three steps"
          description="A short, predictable flow built around the way Bangladesh's intercity trains actually run."
        />

        <ol className="mt-10 grid list-none gap-px overflow-hidden rounded-2xl border border-forest-900/12 bg-forest-900/10 p-0 md:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon
            return (
              <li key={step.title} className="bg-paper p-6 sm:p-7">
                <div className="flex items-center justify-between gap-4">
                  <span className="grid size-10 place-items-center rounded-xl bg-forest-800 text-paper">
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[12px] font-semibold tracking-[0.14em] text-saffron-600">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-5 font-heading text-[18px] font-semibold text-forest-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-ink-muted">
                  {step.description}
                </p>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

function PopularRoutes() {
  const date = dhakaToday()

  return (
    <section
      aria-labelledby="popular-routes-heading"
      className="border-t border-forest-900/10 bg-paper-dim/60"
    >
      <div className="mx-auto max-w-300 px-5 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            id="popular-routes-heading"
            eyebrow="Popular routes"
            title="Start with a corridor we run"
            description="Jump straight into a search for a busy route, then adjust the date and passenger count on the results page."
          />

          <Link
            href="/search"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-forest-900/20 px-5 text-[14px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-dim focus-visible:outline-none motion-reduce:transition-none"
          >
            All routes
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <ul className="mt-10 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {routes.map((route) => (
            <li
              key={`${route.fromCode}-${route.toCode}`}
              className="flex min-w-0"
            >
              <Link
                href={`/search?from=${route.fromCode}&to=${route.toCode}&date=${date}&passengers=1`}
                className="group flex w-full flex-col rounded-xl border border-forest-900/12 bg-paper p-5 transition-colors hover:border-forest-800/40 hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-dim focus-visible:outline-none motion-reduce:transition-none"
              >
                <span className="flex items-center gap-2 text-[13px] font-medium text-ink-muted">
                  <MapPin
                    className="size-3.5 shrink-0 text-forest-700"
                    aria-hidden="true"
                  />
                  {route.hint}
                </span>

                <span className="mt-4 flex items-baseline gap-2 font-heading text-[19px] leading-tight font-semibold tracking-[-0.01em] text-forest-900">
                  {route.from}
                  <ArrowRight
                    className="size-4 shrink-0 self-center text-saffron-600 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                  {route.to}
                </span>

                <span className="mt-2 font-mono text-[11.5px] font-semibold tracking-[0.12em] text-forest-700">
                  {route.fromCode} → {route.toCode}
                </span>

                <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-forest-800">
                  Search this route
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function WhyRtbs() {
  return (
    <section
      aria-labelledby="why-rtbs-heading"
      className="border-t border-forest-900/10 bg-paper"
    >
      <div className="mx-auto max-w-300 px-5 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <SectionHeading
              id="why-rtbs-heading"
              eyebrow="Why RTBS"
              title="Built for a simple, honest ticket"
              description="No fare classes, no booking fees, and no refunds to chase. You see the full price before you pay."
            />

            <div className="mt-7 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-forest-900/12 bg-paper-dim/60 px-3 py-1.5 text-[12.5px] font-medium text-forest-900">
                <Users
                  className="size-3.5 text-forest-700"
                  aria-hidden="true"
                />
                1–4 passengers
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-forest-900/12 bg-paper-dim/60 px-3 py-1.5 text-[12.5px] font-medium text-forest-900">
                <ShieldCheck
                  className="size-3.5 text-forest-700"
                  aria-hidden="true"
                />
                SSLCOMMERZ only
              </span>
            </div>
          </div>

          <ul className="grid list-none gap-4 p-0 sm:grid-cols-2">
            {features.map((feature) => {
              const Icon = feature.icon
              return (
                <li
                  key={feature.title}
                  className="rounded-xl border border-forest-900/12 bg-paper p-5 sm:p-6"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-forest-800/10 text-forest-800">
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-heading text-[17px] font-semibold text-forest-900">
                    {feature.title}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-[1.6] text-ink-muted">
                    {feature.description}
                  </p>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

function ClosingCallToAction() {
  return (
    <section aria-labelledby="cta-heading" className="bg-paper">
      <div className="mx-auto max-w-300 px-5 pb-16 sm:px-6 sm:pb-20 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl bg-panel px-6 py-12 sm:px-10 sm:py-14 lg:px-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_120%_at_100%_0%,rgba(226,163,58,0.16),transparent_60%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-24 size-72 rounded-full border border-on-panel/10"
          />

          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <p className="text-[12px] font-semibold tracking-[0.16em] text-saffron-500 uppercase">
                Ready when you are
              </p>
              <h2
                id="cta-heading"
                className="mt-2 font-heading text-[clamp(1.9rem,3.8vw,2.9rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-on-panel"
              >
                Your next journey is a search away.
              </h2>
              <p className="mt-4 max-w-[52ch] text-[15px] leading-[1.65] text-on-panel/70">
                Check departures for your route, hold a seat, and pay in BDT.
                Your bookings stay in one place under your account.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/search"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-on-panel px-5 text-[14px] font-semibold text-panel transition-colors hover:bg-on-panel/90 focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2 focus-visible:ring-offset-panel focus-visible:outline-none motion-reduce:transition-none"
              >
                <Search className="size-4" aria-hidden="true" />
                Search trains
              </Link>
              <Link
                href="/bookings"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-on-panel/25 px-5 text-[14px] font-semibold text-on-panel transition-colors hover:bg-on-panel/10 focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2 focus-visible:ring-offset-panel focus-visible:outline-none motion-reduce:transition-none"
              >
                My bookings
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function HomeSections() {
  return (
    <>
      <HowItWorks />
      <PopularRoutes />
      <WhyRtbs />
      <ClosingCallToAction />
    </>
  )
}

export { HomeSections }
