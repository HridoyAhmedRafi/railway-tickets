import { notFound } from "next/navigation"

import { ConsolePlaceholder } from "@/components/dashboard/console-placeholder"
import { consoleSectionLabel } from "@/lib/console-nav"
import { roleFromSegment } from "@/lib/roles"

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

  return <ConsolePlaceholder role={role} label={label} />
}
