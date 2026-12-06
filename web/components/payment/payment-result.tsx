import type { ReactNode } from "react"

import { SiteFooter } from "@/components/shared/site-footer"
import { SiteHeader } from "@/components/shared/site-header"

/** Shared layout for the gateway return pages (success, fail, and cancel). */
function PaymentResult({
  icon,
  eyebrow,
  title,
  description,
  details,
  children,
}: {
  icon: ReactNode
  eyebrow: string
  title: string
  description: ReactNode
  details?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />

      <main id="main" className="flex-1 bg-paper">
        <section className="mx-auto max-w-300 px-5 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-160 rounded-2xl border border-forest-900/12 bg-paper p-6 text-center shadow-[0_18px_44px_-38px_rgba(7,33,26,0.5)] sm:p-10">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-forest-800 text-paper">
              {icon}
            </span>

            <p className="mt-6 text-[12px] font-semibold tracking-[0.16em] text-forest-700 uppercase">
              {eyebrow}
            </p>

            <h1 className="mt-2 font-heading text-[clamp(1.8rem,4vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
              {title}
            </h1>

            <div className="mx-auto mt-3 max-w-[54ch] text-[14.5px] leading-[1.65] text-ink-muted">
              {description}
            </div>

            {details}

            {children ? (
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {children}
              </div>
            ) : null}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}

export { PaymentResult }
