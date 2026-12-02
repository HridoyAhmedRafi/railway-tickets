import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { AddTrainForm } from "@/components/dashboard/add-train-form"
import { ConsolePlaceholder } from "@/components/dashboard/console-placeholder"
import { consoleSectionLabel } from "@/lib/console-nav"
import { roleFromSegment, roleLabel } from "@/lib/roles"

export const metadata: Metadata = {
  title: { absolute: "Trains · RTBS Operations" },
}

export default async function TrainsPage({
  params,
}: PageProps<"/dashboard/[role]/trains">) {
  const { role: segment } = await params
  const role = roleFromSegment(segment)

  if (!role) notFound()

  if (role === "admin") {
    return (
      <ConsolePlaceholder
        role={role}
        label={consoleSectionLabel(role, "trains") ?? "Trains"}
      />
    )
  }

  // Trains are an operator section; passengers do not have it in their nav.
  if (role !== "train_operator") notFound()

  return (
    <div>
      <header className="max-w-2xl">
        <p className="text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          {roleLabel(role)} console
        </p>
        <h1 className="mt-2 font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
          Trains
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6] text-ink-muted">
          Add a train to the fleet you operate. The form is ready for the
          create-train API, which is not connected yet.
        </p>
      </header>

      <AddTrainForm />
    </div>
  )
}
