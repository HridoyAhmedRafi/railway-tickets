"use client"

import * as React from "react"
import Link from "next/link"
import { Check } from "lucide-react"

type AuthAction = { href: string; label: string }

type AuthSuccessProps = {
  title: string
  action: AuthAction
  secondaryAction?: AuthAction
  children: React.ReactNode
}

const primaryActionClass =
  "inline-flex h-12 items-center justify-center rounded-xl bg-forest-800 px-5 text-[15px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

const secondaryActionClass =
  "inline-flex h-12 items-center justify-center rounded-xl border border-forest-900/20 px-5 text-[15px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"

function AuthSuccess({
  title,
  action,
  secondaryAction,
  children,
}: AuthSuccessProps) {
  const headingRef = React.useRef<HTMLHeadingElement>(null)

  React.useEffect(() => {
    // Move focus so screen readers announce the result of the submission.
    headingRef.current?.focus()
  }, [])

  return (
    <div>
      <span className="grid size-12 place-items-center rounded-full bg-forest-100 text-forest-800">
        <Check className="size-5.5" strokeWidth={2.4} aria-hidden="true" />
      </span>

      <h1
        ref={headingRef}
        tabIndex={-1}
        className="mt-5 font-heading text-[clamp(1.6rem,4vw,2rem)] leading-[1.1] font-semibold tracking-[-0.025em] text-forest-950 outline-none"
      >
        {title}
      </h1>

      <div className="mt-3 max-w-[46ch] text-[14.5px] leading-[1.65] text-ink-muted">
        {children}
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Link href={action.href} className={primaryActionClass}>
          {action.label}
        </Link>
        {secondaryAction ? (
          <Link href={secondaryAction.href} className={secondaryActionClass}>
            {secondaryAction.label}
          </Link>
        ) : null}
      </div>
    </div>
  )
}

export { AuthSuccess }
