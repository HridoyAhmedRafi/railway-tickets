import { redirect } from "next/navigation"

import { dashboardPath, toRole } from "@/lib/roles"
import { getSession } from "@/lib/session"

/** Sends each account to the console for its role. */
export default async function DashboardIndexPage() {
  const session = await getSession()

  if (!session) {
    redirect("/login")
  }

  redirect(dashboardPath(toRole(session.user.role)))
}
