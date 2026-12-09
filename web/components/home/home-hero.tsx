import Image from "next/image"
import { Clock, ShieldCheck } from "lucide-react"

import { TripSearchForm } from "@/components/home/trip-search-form"
import { cn } from "@/lib/utils"

const corridor = ["Dhaka", "Cumilla", "Feni", "Chattogram"]
//
function CorridorMotif() {
  return (
    <div
      aria-hidden="true"
      className="relative hidden self-end justify-self-end lg:block"
    >
      <ol>
        {corridor.map((name, index) => {
          const isFirst = index === 0
          const isLast = index === corridor.length - 1
          const isTerminal = isFirst || isLast
          return (
            <li
              key={name}
              style={{ animationDelay: `${300 + index * 140}ms` }}
              className={cn(
                "relative flex animate-hero-stop items-center gap-4",
                isFirst ? "pb-3" : isLast ? "pt-3" : "py-3"
              )}
            >
              <span
                className={cn(
                  "relative z-10 size-2.75 shrink-0 rounded-full border",
                  isTerminal
                    ? "border-on-panel/70 bg-on-panel"
                    : "border-on-panel/40 bg-panel"
                )}
              />
              <span className="text-[13px] font-medium text-on-panel/60">
                {name}
              </span>
            </li>
          )
        })}
      </ol>
      <span
        style={{ animationDelay: "120ms" }}
        className="absolute top-2 bottom-2 left-1.25 w-px origin-top animate-hero-route bg-on-panel/20"
      />
    </div>
  )
}

function HomeHero() {
  return (
    <section aria-labelledby="hero-heading" className="bg-paper">
      <div className="relative overflow-hidden bg-panel pb-24 md:pb-28">
        <div aria-hidden="true" className="absolute inset-0">
          <Image
            src="/images/hero-rail.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-panel/72" />
          <div className="absolute inset-0 bg-gradient-to-r from-panel via-panel/70 to-panel/15" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-panel to-transparent" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_88%_-10%,rgba(226,163,58,0.12),transparent_60%)]"
        />
        <div className="relative mx-auto grid max-w-300 gap-10 px-5 pt-12 sm:px-6 md:pt-16 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-14 lg:px-8">
          <div>
            <h1
              id="hero-heading"
              className="max-w-[13ch] animate-hero-settle font-heading text-[clamp(2.7rem,7vw,4.5rem)] leading-[0.95] font-semibold tracking-[-0.035em] text-on-panel"
            >
              Your Journey Starts Here.
            </h1>
            <p
              style={{ animationDelay: "140ms" }}
              className="mt-6 max-w-[46ch] animate-hero-rise text-[16.5px] leading-[1.65] text-on-panel/75 md:text-[17px]"
            >
              Search trains across Bangladesh, choose your seats, and hold them
              for 10 minutes while you pay. One flat fare per passenger, with no
              booking fees.
            </p>
            <ul
              style={{ animationDelay: "140ms" }}
              className="mt-8 flex animate-hero-rise flex-wrap items-center gap-x-6 gap-y-3 text-[13.5px] font-medium text-on-panel/70"
            >
              <li className="flex items-center gap-2">
                <Clock
                  className="size-4 shrink-0 text-on-panel/50"
                  aria-hidden="true"
                />
                Seats held for 10 minutes
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck
                  className="size-4 shrink-0 text-on-panel/50"
                  aria-hidden="true"
                />
                Secure payment with SSLCOMMERZ
              </li>
            </ul>
          </div>

          <CorridorMotif />
        </div>
      </div>

      <div
        style={{ animationDelay: "200ms" }}
        className="relative z-10 mx-auto -mt-12 max-w-300 animate-hero-ticket px-5 pb-16 sm:px-6 lg:px-8"
      >
        <TripSearchForm />
      </div>
    </section>
  )
}

export { HomeHero }
