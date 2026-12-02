import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"

import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { auth } from "@/lib/auth"
import {
  dashboardPath,
  roleFromSegment,
  roleLabel,
  toRole,
} from "@/lib/roles"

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

  // Each console is private to its role. Guests sign in, and a signed-in
  // account is sent to its own console instead of another role's.
  if (!session) {
    redirect("/login")
  }

  const sessionRole = toRole(session.user.role)

  if (sessionRole !== role) {
    redirect(dashboardPath(sessionRole))
  }

  const user = {
    name: session.user.name,
    email: session.user.email,
    role: sessionRole,
    image: session.user.image,
  }

  return (
    <DashboardShell user={user} navRole={role}>
      {children}
    </DashboardShell>
  )
}
