import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { dashboardPath, toRole } from "@/lib/roles"

/**
 * Public entry point for "My bookings". Sends guests to sign in first, then
 * resolves the account's own console so one link works for every role.
 */
export default async function BookingsPage() {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    redirect("/login?redirect=/bookings")
  }

  redirect(`${dashboardPath(toRole(session.user.role))}/bookings`)
}
