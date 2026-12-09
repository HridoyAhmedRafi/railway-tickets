import { Banknote, Clock, ShieldCheck, TrainTrack } from "lucide-react"

import { cn } from "@/lib/utils"

const trustPoints = [
  { icon: Clock, text: "Seats held for 10 minutes while you pay" },
  { icon: Banknote, text: "Flat fare per passenger, no booking fees" },
  { icon: ShieldCheck, text: "Secure payment with SSLCOMMERZ" },
]

const copy = {
  "sign-up": {
    title: "Your seat, held while you pay.",
    description:
      "A passenger account keeps your bookings in one place. Search trains across Bangladesh, choose your seats, and pay in BDT.",
  },
  "sign-in": {
    title: "Welcome back to the platform.",
    description:
      "Sign in to pick up your bookings and book your next journey across Bangladesh.",
  },
} as const

function AuthShell({
  mode,
  children,
}: {
  mode: keyof typeof copy
  children: React.ReactNode
}) {
  const content = copy[mode]

  return (
    <div className="mx-auto max-w-300 px-5 py-9 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
      <div
        className={cn(
          "mx-auto",
          mode === "sign-up" ? "max-w-5xl" : "max-w-4xl"
        )}
      >
        {/* The whole card is a ticket: saffron platform edge, forest stub,
            perforated seam, paper counter. */}
        <div className="overflow-hidden rounded-[18px] border border-t-[3px] border-forest-900/10 border-t-saffron-500 bg-paper shadow-[0_28px_60px_-32px_rgba(7,33,26,0.55)]">
          <div className="grid lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1fr)]">
            <aside className="relative overflow-hidden bg-panel px-5 pt-6 pb-6 text-on-panel sm:px-8 sm:pt-8 sm:pb-9 lg:flex lg:flex-col lg:px-9 lg:py-10">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_88%_-10%,rgba(226,163,58,0.14),transparent_60%)]"
              />

              <div className="relative">
                <p className="flex items-center gap-2 text-[12.5px] font-semibold text-saffron-500">
                  <TrainTrack
                    className="size-4"
                    strokeWidth={2.1}
                    aria-hidden="true"
                  />
                  Passenger account
                </p>
                <p className="mt-2.5 max-w-[20ch] font-heading text-[20px] leading-[1.1] font-semibold tracking-[-0.02em] text-on-panel sm:mt-3 sm:text-[26px] lg:max-w-[16ch] lg:text-[32px]">
                  {content.title}
                </p>
                <p className="mt-2.5 hidden max-w-[38ch] text-[13.5px] leading-[1.6] text-on-panel/70 sm:block lg:mt-3 lg:text-[14px]">
                  {content.description}
                </p>
              </div>

              <ul className="relative mt-auto hidden gap-3.5 border-t border-on-panel/10 pt-6 lg:flex lg:flex-col">
                {trustPoints.map(({ icon: Icon, text }) => (
                  <li
                    key={text}
                    className="flex items-start gap-2.5 text-[13px] leading-normal text-on-panel/65"
                  >
                    <Icon
                      className="mt-0.5 size-4 shrink-0 text-on-panel/45"
                      aria-hidden="true"
                    />
                    {text}
                  </li>
                ))}
              </ul>

              <p className="relative mt-6 hidden items-center gap-2 border-t border-on-panel/10 pt-4 text-[11.5px] font-medium text-on-panel/60 lg:flex">
                Passenger account
                <span
                  aria-hidden="true"
                  className="h-px flex-1 bg-on-panel/10"
                />
                Bangladesh Railway
              </p>
            </aside>

            <div className="relative border-t border-dashed border-forest-900/25 px-5 py-7 sm:px-8 sm:py-10 lg:border-t-0 lg:border-l lg:px-10 lg:py-11">
              <span
                aria-hidden="true"
                className="absolute -top-3.5 -left-3.5 hidden size-7 rounded-full bg-paper lg:block"
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-3.5 -left-3.5 hidden size-7 rounded-full bg-paper lg:block"
              />
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export { AuthShell }
