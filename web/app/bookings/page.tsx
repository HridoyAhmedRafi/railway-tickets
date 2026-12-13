import { redirect } from "next/navigation"

import { dashboardPath, toRole } from "@/lib/roles"
import { getSession } from "@/lib/session"

/**
 * Public entry point for "My bookings". Sends guests to sign in first, then
 * resolves the account's own console so one link works for every role.
 */
export default async function BookingsPage() {
  const session = await getSession()

  if (!session) {
    redirect("/login?redirect=/bookings")
  }

  redirect(`${dashboardPath(toRole(session.user.role))}/bookings`)
}
