import { apiRequest } from "@/lib/api-client"
import { toRole, type Role } from "@/lib/roles"

type ApiUser = {
  id: string
  name: string
  email: string
  role: string
  createdAt: string | null
}

type ConsoleUser = {
  id: string
  name: string
  email: string
  role: Role
}

type RoleUpdateResult = {
  id: string
  name: string
  role: Role
  changed: boolean
  sessionsRevoked: number
}

async function listUsers(): Promise<ConsoleUser[]> {
  const users = await apiRequest<ApiUser[]>("/admin/users")

  return users.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: toRole(user.role),
  }))
}

function updateUserRole(
  userId: string,
  role: Role
): Promise<RoleUpdateResult> {
  return apiRequest<RoleUpdateResult>(
    `/admin/users/${encodeURIComponent(userId)}/role`,
    { method: "PATCH", body: { role } }
  )
}

export { listUsers, updateUserRole }
export type { ConsoleUser, RoleUpdateResult }
