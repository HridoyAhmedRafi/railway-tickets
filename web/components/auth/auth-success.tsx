"use client"

import * as React from "react"
import Link from "next/link"
import { Check } from "lucide-react"

type AuthSuccessProps = {
  title: string
  action: { href: string; label: string }
  children: React.ReactNode
}

function AuthSuccess({ title, action, children }: AuthSuccessProps) {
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

      <Link
        href={action.href}
        className="mt-7 inline-flex h-12 items-center justify-center rounded-xl bg-forest-800 px-5 text-[15px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"
      >
        {action.label}
      </Link>
    </div>
  )
}

export { AuthSuccess }
