import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"

import { TrainsConsole } from "@/components/dashboard/trains-console"
import { auth } from "@/lib/auth"
import { ApiError } from "@/lib/api-client"
import { roleFromSegment, roleLabel } from "@/lib/roles"
import { listTrains, type Train } from "@/lib/trains-api"

export const metadata: Metadata = {
  title: { absolute: "Trains · RTBS Operations" },
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "The train list could not be loaded right now."
}

export default async function TrainsPage({
  params,
}: PageProps<"/dashboard/[role]/trains">) {
  const { role: segment } = await params
  const role = roleFromSegment(segment)

  if (!role) notFound()

  // Trains are an admin/operator section; passengers do not have it in their nav.
  if (role !== "admin" && role !== "train_operator") notFound()

  const session =
    role === "train_operator"
      ? await auth.api.getSession({ headers: await headers() })
      : null

  if (role === "train_operator" && !session) notFound()

  let trains: Train[] = []
  let loadError: string | null = null

  try {
    trains =
      role === "admin"
        ? await listTrains()
        : await listTrains({ createdByUserId: session?.user.id ?? "" })
  } catch (error) {
    loadError = errorMessage(error)
  }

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
          {role === "admin"
            ? "Add trains and manage every train on the platform. Each record keeps the creator's user id and email."
            : "Add trains and manage the fleet you created. Each record keeps your user id and email as the creator."}
        </p>
      </header>

      <TrainsConsole role={role} trains={trains} loadError={loadError} />
    </div>
  )
}
