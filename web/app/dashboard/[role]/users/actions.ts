"use server"

import { revalidatePath } from "next/cache"
import { headers } from "next/headers"
import { ObjectId } from "mongodb"

import { auth } from "@/lib/auth"
import { getDb } from "@/lib/mongodb"
import { isRole, roleLabel } from "@/lib/roles"

type UpdateRoleResult = { ok: true; message: string } | { ok: false; message: string }

/**
 * Changes a user's role. Mirrors the documented `PATCH /admin/users/{id}/role`
 * behaviour: the role must be one of the three approved values, the last
 * active admin cannot be demoted, and any role change revokes the target's
 * sessions.
 *
 * Role-based access to this action is intentionally not enforced yet.
 */
async function updateUserRole(input: {
  userId: string
  role: string
}): Promise<UpdateRoleResult> {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    return { ok: false, message: "Sign in before changing a role." }
  }

  const { userId, role } = input

  if (!ObjectId.isValid(userId)) {
    return { ok: false, message: "That account could not be found." }
  }

  if (!isRole(role)) {
    return { ok: false, message: "Choose one of the three approved roles." }
  }

  const db = await getDb()
  const targetId = new ObjectId(userId)
  const target = await db
    .collection("user")
    .findOne({ _id: targetId }, { projection: { name: 1, role: 1 } })

  if (!target) {
    return { ok: false, message: "That account no longer exists." }
  }

  const currentRole = isRole(target.role) ? target.role : "passenger"

  if (currentRole === role) {
    return { ok: true, message: "That role is already set." }
  }

  if (currentRole === "admin" && role !== "admin") {
    const admins = await db
      .collection("user")
      .countDocuments({ role: "admin" })

    if (admins <= 1) {
      return {
        ok: false,
        message:
          "The last admin cannot be demoted. Promote another admin first.",
      }
    }
  }

  await db
    .collection("user")
    .updateOne({ _id: targetId }, { $set: { role, updatedAt: new Date() } })

  // BR-ROLE-09 and the demotion rule: role changes revoke active sessions.
  await db.collection("session").deleteMany({ userId: targetId })

  revalidatePath("/dashboard/[role]/users", "page")

  return {
    ok: true,
    message: `Role updated. ${
      typeof target.name === "string" ? target.name : "The account"
    } is now ${roleLabel(role).toLowerCase()}, and their sessions were revoked.`,
  }
}

export { updateUserRole }
export type { UpdateRoleResult }
