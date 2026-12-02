import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"

import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { auth } from "@/lib/auth"
import { roleFromSegment, roleLabel, toRole } from "@/lib/roles"

export async function generateMetadata({
  params,
}: LayoutProps<"/dashboard/[role]">): Promise<Metadata> {
  const { role: segment } = await params
  const role = roleFromSegment(segment)

  return {
    title: role ? `${roleLabel(role)} dashboard` : "Dashboard",
  }
}

export default async function RoleDashboardLayout({
  children,
  params,
}: LayoutProps<"/dashboard/[role]">) {
  const { role: segment } = await params
  const role = roleFromSegment(segment)

  if (!role) notFound()

  const session = await auth.api.getSession({ headers: await headers() })

  const user = session
    ? {
        name: session.user.name,
        email: session.user.email,
        role: toRole(session.user.role),
        image: session.user.image,
      }
    : null

  return (
    <DashboardShell user={user} navRole={role}>
      {children}
    </DashboardShell>
  )
}
