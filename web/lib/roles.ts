export const ROLES = ["passenger", "train_operator", "admin"] as const

export type Role = (typeof ROLES)[number]

const roleLabels: Record<Role, string> = {
  passenger: "Passenger",
  train_operator: "Train operator",
  admin: "Admin",
}

const roleScopes: Record<Role, string> = {
  passenger: "Passenger account",
  train_operator: "Own trains only",
  admin: "Full platform access",
}

/** URL segment for each role's console. Keep `train_operator` short in URLs. */
const roleSegments: Record<Role, string> = {
  passenger: "passenger",
  train_operator: "operator",
  admin: "admin",
}

function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value)
}

/** Existing accounts may predate the role field; they are passengers. */
function toRole(value: unknown): Role {
  return isRole(value) ? value : "passenger"
}

function roleLabel(role: Role): string {
  return roleLabels[role]
}

function roleScope(role: Role): string {
  return roleScopes[role]
}

/** `/dashboard/passenger`, `/dashboard/operator`, `/dashboard/admin`. */
function dashboardPath(role: Role): string {
  return `/dashboard/${roleSegments[role]}`
}

function roleFromSegment(segment: string): Role | null {
  const match = (Object.entries(roleSegments) as [Role, string][]).find(
    ([, value]) => value === segment
  )

  return match ? match[0] : null
}

export {
  dashboardPath,
  isRole,
  roleFromSegment,
  roleLabel,
  roleScope,
  toRole,
}
