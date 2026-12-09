import Link from "next/link"
import { TrainTrack } from "lucide-react"

const quickLinks = [
  { href: "/", label: "Home" },
  { href: "/bookings", label: "My bookings" },
]

// Demo support inbox: replace with the live address before launch.
const supportEmail = "support@rtbs.demo"

const linkClass =
  "inline-flex min-h-11 items-center rounded-md text-[14.5px] font-medium text-on-panel/80 transition-colors hover:text-on-panel focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2 focus-visible:ring-offset-panel-deep focus-visible:outline-none motion-reduce:transition-none"

const columnHeadingClass =
  "font-heading text-[13px] font-semibold tracking-[0.01em] text-on-panel"

function SiteFooter() {
  return (
    <footer className="bg-panel-deep text-on-panel">
      <div aria-hidden="true" className="h-0.75 bg-saffron-500" />

      <div className="mx-auto max-w-300 px-5 sm:px-6 lg:px-8">
        <div className="grid gap-10 py-14 sm:py-16 md:grid-cols-[minmax(0,1.55fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-x-0 lg:py-18">
          <div className="md:pr-10 lg:pr-16">
            <Link
              href="/"
              aria-label="RTBS home"
              className="inline-flex min-h-11 items-center gap-2.5 rounded-lg py-1 focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-4 focus-visible:ring-offset-panel-deep focus-visible:outline-none"
            >
              <span className="relative grid size-9 place-items-center overflow-hidden rounded-[10px] bg-on-panel text-panel-deep">
                <TrainTrack
                  className="size-4.75"
                  strokeWidth={2.1}
                  aria-hidden="true"
                />
                <span className="absolute inset-x-0 bottom-0 h-0.75 bg-saffron-500" />
              </span>
              <span className="font-heading text-[19px] font-semibold tracking-[-0.02em] text-on-panel">
                RTBS
              </span>
            </Link>

            <p className="mt-4 max-w-[42ch] text-[14.5px] leading-[1.7] text-on-panel/70">
              Railway tickets for Bangladesh, in one place. Search a route,
              choose your seat, and pay in BDT with no booking fees.
            </p>
          </div>

          <nav
            aria-labelledby="footer-quick-links"
            className="border-t border-on-panel/10 pt-8 md:border-t-0 md:border-l md:pt-1 md:pl-8 lg:pl-10"
          >
            <h2 id="footer-quick-links" className={columnHeadingClass}>
              Quick links
            </h2>
            <ul className="mt-2 flex flex-col">
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <section
            aria-labelledby="footer-support"
            className="border-t border-on-panel/10 pt-8 md:border-t-0 md:border-l md:pt-1 md:pl-8 lg:pl-10"
          >
            <h2 id="footer-support" className={columnHeadingClass}>
              Support
            </h2>
            <ul className="mt-2 flex flex-col">
              <li>
                <a href={`mailto:${supportEmail}`} className={linkClass}>
                  Contact us
                </a>
                <p className="text-[13px] font-normal text-on-panel/55">
                  {supportEmail}
                </p>
              </li>
              <li>
                <Link href="/bookings" className={linkClass}>
                  Booking help
                </Link>
              </li>
            </ul>
            <p className="mt-3 max-w-[32ch] text-[13px] leading-[1.6] text-on-panel/55">
              Cancelling releases your seats immediately and is not refundable.
            </p>
          </section>
        </div>

        <div className="border-t border-on-panel/10 py-6">
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-[13px] text-on-panel/60">
              © 2026 RTBS. All rights reserved.
            </p>
            <p className="text-[13px] text-on-panel/60">
              BUILD WITH BY <span className="font-bold text-white">HRIDOY</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}

export { SiteFooter }
