import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Ticket } from "lucide-react"

import { dashboardPath, roleFromSegment } from "@/lib/roles"
import { getTrain } from "@/lib/trains-api"

export const metadata: Metadata = {
  title: { absolute: "Tickets · RTBS Operations" },
}

export default async function TrainTicketsPage({
  params,
}: PageProps<"/dashboard/[role]/trains/[trainId]/tickets">) {
  const { role: segment, trainId } = await params
  const role = roleFromSegment(segment)

  // Tickets are an admin console view for now; operators do not have the link.
  if (role !== "admin") notFound()

  const train = await getTrain(trainId).catch(() => null)

  return (
    <div>
      <header className="max-w-2xl">
        <p className="text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          Admin console
        </p>
        <h1 className="mt-2 font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
          Tickets
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6] text-ink-muted">
          {train
            ? `Tickets for ${train.name} · ${train.number}.`
            : "Tickets for this train."}
        </p>
      </header>

      <div className="mt-8 rounded-xl border border-dashed border-forest-900/20 bg-paper/60 px-5 py-10 text-center">
        <Ticket className="mx-auto size-6 text-forest-700" aria-hidden="true" />
        <p className="mt-3 text-[14.5px] font-semibold text-forest-900">
          No tickets yet
        </p>
        <p className="mx-auto mt-1 max-w-md text-[13.5px] leading-[1.55] text-ink-muted">
          This page is empty for now. Tickets sold for this train will be listed
          here once the view is built.
        </p>
        <Link
          href={`${dashboardPath(role)}/trains`}
          className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-forest-900/20 px-4 text-[13.5px] font-semibold text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none motion-reduce:transition-none"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to trains
        </Link>
      </div>
    </div>
  )
}
