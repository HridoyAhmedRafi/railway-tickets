import type { Metadata } from "next"
import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"

import {
  UsersTable,
  type ConsoleUserRow,
} from "@/components/dashboard/users-table"
import { auth } from "@/lib/auth"
import { ApiError } from "@/lib/api-client"
import { roleFromSegment } from "@/lib/roles"
import { listUsers } from "@/lib/users-api"

export const metadata: Metadata = {
  title: { absolute: "Users · RTBS Operations" },
}

export default async function UsersPage({
  params,
}: PageProps<"/dashboard/[role]/users">) {
  const { role: segment } = await params
  const role = roleFromSegment(segment)

  // Users are part of the admin console only; the other roles do not have it
  // in their nav. Access is still not role-gated (no admin check yet).
  if (role !== "admin") notFound()

  const requestHeaders = await headers()
  const session = await auth.api.getSession({ headers: requestHeaders })

  let users: ConsoleUserRow[] = []
  let loadError: string | null = null

  try {
    users = await listUsers()
  } catch (error) {
    loadError =
      error instanceof ApiError
        ? error.message
        : "The user list could not be loaded right now."
  }

  return (
    <div>
      <header className="max-w-2xl">
        <p className="text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          Access
        </p>
        <h1 className="mt-2 font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-forest-900">
          Users
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6] text-ink-muted">
          Set each person&apos;s role. A role change revokes their active
          sessions, so they sign in again with the new access.
        </p>
      </header>

      {session ? null : (
        <div className="mt-6 rounded-xl border border-forest-900/15 bg-paper px-5 py-4">
          <p className="text-[14px] text-ink">
            You are browsing without a session. Role changes need a signed-in
            account.{" "}
            <Link
              href="/login"
              className="font-semibold text-forest-800 underline decoration-saffron-500 underline-offset-2 hover:text-forest-900 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
            >
              Sign in
            </Link>
          </p>
        </div>
      )}

      {loadError ? (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4 dark:border-red-400/30 dark:bg-red-950/40"
        >
          <p className="text-[14px] text-red-800 dark:text-red-200">
            {loadError}
          </p>
        </div>
      ) : (
        <UsersTable
          users={users}
          currentUserId={session?.user.id ?? null}
          canEdit={Boolean(session)}
        />
      )}
    </div>
  )
}
