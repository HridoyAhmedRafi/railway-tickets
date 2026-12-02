import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Construction } from "lucide-react"

import { consoleSectionLabel } from "@/lib/console-nav"
import { dashboardPath, roleFromSegment, roleLabel } from "@/lib/roles"

/**
 * Placeholder for console sections that are linked in the role nav but not
 * built yet. Unknown sections still 404.
 */
export default async function ConsoleSectionPage({
  params,
}: PageProps<"/dashboard/[role]/[...section]">) {
  const { role: segment, section } = await params
  const role = roleFromSegment(segment)

  if (!role) notFound()

  const label = consoleSectionLabel(role, section.join("/"))

  if (!label) notFound()

  const base = dashboardPath(role)

  return (
    <div>
      <header className="max-w-2xl">
        <p className="text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          {roleLabel(role)} console
        </p>
        <h1 className="mt-2 font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
          {label}
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6] text-ink-muted">
          This section is not built yet. The navigation and route are in place
          so it can be added next.
        </p>
      </header>

      <div className="mt-8 rounded-xl border border-dashed border-forest-900/20 bg-paper/60 px-5 py-10 text-center">
        <Construction
          className="mx-auto size-6 text-forest-700"
          aria-hidden="true"
        />
        <p className="mt-3 text-[14.5px] font-semibold text-forest-900">
          {label} is coming soon
        </p>
        <p className="mx-auto mt-1 max-w-md text-[13.5px] leading-[1.55] text-ink-muted">
          Your role&apos;s navigation is ready. This page will be implemented
          as its own task.
        </p>
        <Link
          href={base}
          className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-forest-900/20 px-4 text-[14px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to dashboard
        </Link>
      </div>
    </div>
  )
}
