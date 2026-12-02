import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { dashboardPath, toRole } from "@/lib/roles"

/** Sends each account to the console for its role. */
export default async function DashboardIndexPage() {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    redirect("/login")
  }

  redirect(dashboardPath(toRole(session.user.role)))
}
