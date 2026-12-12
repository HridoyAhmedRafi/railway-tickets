"use server"

import { revalidatePath } from "next/cache"
import { headers } from "next/headers"

import { auth } from "@/lib/auth"
import { ApiError } from "@/lib/api-client"
import { isRole, roleLabel, toRole } from "@/lib/roles"
import { updateUserRole as changeUserRole } from "@/lib/users-api"

type UpdateRoleResult =
  { ok: true; message: string } | { ok: false; message: string }

/**
 * Changes a user's role through the API's documented
 * `PATCH /admin/users/{id}/role` endpoint. The API owns the last-admin guard
 * and the session revocation; this action only reports the outcome.
 */
async function updateUserRole(input: {
  userId: string
  role: string
}): Promise<UpdateRoleResult> {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    return { ok: false, message: "Sign in before changing a role." }
  }

  if (toRole(session.user.role) !== "admin") {
    return { ok: false, message: "Only admins can change roles." }
  }

  const { userId, role } = input

  if (!isRole(role)) {
    return { ok: false, message: "Choose one of the three approved roles." }
  }

  try {
    const result = await changeUserRole(userId, role)

    revalidatePath("/dashboard/[role]/users", "page")

    if (!result.changed) {
      return { ok: true, message: "That role is already set." }
    }

    const revoked =
      result.sessionsRevoked === 1
        ? "1 active session was"
        : `${result.sessionsRevoked} active sessions were`

    return {
      ok: true,
      message: `Role updated. ${result.name} is now ${roleLabel(
        result.role
      ).toLowerCase()}, and ${revoked} revoked.`,
    }
  } catch (error) {
    return { ok: false, message: messageFor(error) }
  }
}

function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "API_UNAVAILABLE") {
      return "The API is not reachable. Start the API server and try again."
    }

    return error.message
  }

  return "The role could not be updated. Try again."
}

export { updateUserRole }
export type { UpdateRoleResult }
