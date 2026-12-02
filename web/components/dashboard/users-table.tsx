"use client"

import * as React from "react"
import { Loader2, Search } from "lucide-react"

import { updateUserRole } from "@/app/dashboard/[role]/users/actions"
import { ROLES, roleLabel, type Role } from "@/lib/roles"
import { cn } from "@/lib/utils"

type ConsoleUserRow = {
  id: string
  name: string
  email: string
  role: Role
}

type Feedback = { tone: "success" | "error"; text: string }

function UsersTable({
  users,
  currentUserId,
  canEdit,
}: {
  users: ConsoleUserRow[]
  currentUserId: string | null
  canEdit: boolean
}) {
  const [rows, setRows] = React.useState(users)
  const [drafts, setDrafts] = React.useState<Record<string, Role>>(() =>
    Object.fromEntries(users.map((user) => [user.id, user.role]))
  )
  const [savingId, setSavingId] = React.useState<string | null>(null)
  const [feedback, setFeedback] = React.useState<Feedback | null>(null)
  const [query, setQuery] = React.useState("")

  const needle = query.trim().toLowerCase()
  const visible = needle
    ? rows.filter((user) =>
        `${user.name} ${user.email}`.toLowerCase().includes(needle)
      )
    : rows

  async function save(userId: string) {
    const role = drafts[userId]
    if (!role) return

    setSavingId(userId)
    setFeedback(null)

    const savedRole = rows.find((user) => user.id === userId)?.role

    try {
      const result = await updateUserRole({ userId, role })

      if (!result.ok) {
        // Put the row back on its stored role so the rejected choice is not
        // mistaken for the account's current access.
        if (savedRole) {
          setDrafts((current) => ({ ...current, [userId]: savedRole }))
        }
        setFeedback({ tone: "error", text: result.message })
        return
      }

      setRows((current) =>
        current.map((user) => (user.id === userId ? { ...user, role } : user))
      )
      setFeedback({ tone: "success", text: result.message })
    } catch {
      setFeedback({
        tone: "error",
        text: "Something went wrong while saving. Try again.",
      })
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="mt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <label htmlFor="user-search" className="sr-only">
            Search accounts by name or email
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="user-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name or email"
            className="h-11 w-full rounded-lg border border-forest-900/20 bg-paper pr-3 pl-9 text-[14px] text-ink placeholder:text-ink-muted focus-visible:border-forest-700 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-dim focus-visible:outline-none"
          />
        </div>

        <p className="text-[13px] text-ink-muted">
          {needle
            ? `${visible.length} of ${rows.length} accounts`
            : `${rows.length} ${rows.length === 1 ? "account" : "accounts"}`}
        </p>
      </div>

      {feedback ? (
        feedback.tone === "error" ? (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-alert/25 bg-alert/5 px-4 py-3 text-[13.5px] font-medium text-alert"
          >
            {feedback.text}
          </p>
        ) : (
          <p
            role="status"
            className="mt-4 rounded-lg border border-forest-700/25 bg-forest-100/60 px-4 py-3 text-[13.5px] font-medium text-forest-800"
          >
            {feedback.text}
          </p>
        )
      ) : null}

      <ul className="mt-4 divide-y divide-forest-900/10 rounded-xl border border-forest-900/12 bg-paper">
        {visible.length === 0 ? (
          <li className="px-5 py-10 text-center text-[14px] text-ink-muted">
            {rows.length === 0
              ? "No accounts exist yet."
              : "No accounts match your search."}
          </li>
        ) : (
          visible.map((user) => {
            const savedRole = user.role
            const draftRole = drafts[user.id] ?? savedRole
            const dirty = draftRole !== savedRole
            const saving = savingId === user.id
            const isSelf = user.id === currentUserId

            return (
              <li
                key={user.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-forest-900">
                    <span className="truncate">{user.name}</span>
                    {isSelf ? (
                      <span className="rounded-full bg-forest-100 px-2 py-0.5 text-[11px] font-semibold text-forest-800">
                        You
                      </span>
                    ) : null}
                  </p>
                  <p className="truncate text-[13px] text-ink-muted">
                    {user.email}
                  </p>
                </div>

                <div className="flex items-center gap-2 sm:shrink-0">
                  <div>
                    <label
                      htmlFor={`role-${user.id}`}
                      className="sr-only"
                    >
                      Role for {user.name}
                    </label>
                    <select
                      id={`role-${user.id}`}
                      value={draftRole}
                      disabled={!canEdit || saving}
                      onChange={(event) => {
                        const next = event.target.value as Role
                        setDrafts((current) => ({
                          ...current,
                          [user.id]: next,
                        }))
                      }}
                      className={cn(
                        "h-11 rounded-lg border border-forest-900/20 bg-paper px-3 text-[14px] font-medium text-ink",
                        "focus-visible:border-forest-700 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:opacity-60",
                        "focus-visible:outline-none"
                      )}
                    >
                      {ROLES.map((role) => (
                        <option key={role} value={role}>
                          {roleLabel(role)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => save(user.id)}
                    disabled={!canEdit || !dirty || savingId !== null}
                    aria-label={`Save role for ${user.name}`}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-forest-800 px-4 text-[14px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-forest-900/15 disabled:text-ink-muted motion-reduce:transition-none"
                  >
                    {saving ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    {saving ? "Saving…" : "Save"}
                  </button>
                </div>
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}

export { UsersTable }
export type { ConsoleUserRow }
