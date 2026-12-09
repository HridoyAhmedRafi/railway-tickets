"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Loader2, LogOut, Menu, TrainTrack, X } from "lucide-react"

import { UserAvatar } from "@/components/shared/user-avatar"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { useSignOut } from "@/hooks/use-sign-out"
import { consoleNav, type ConsoleNavGroup } from "@/lib/console-nav"
import type { Role } from "@/lib/roles"
import { roleLabel, roleScope } from "@/lib/roles"
import { cn } from "@/lib/utils"

type ConsoleUser = {
  name: string
  email: string
  role: Role
  image?: string | null
}

const consoleTaglines: Record<Role, string> = {
  passenger: "Passenger",
  train_operator: "Operator",
  admin: "Operations",
}

const navLinkClass =
  "relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2 focus-visible:ring-offset-panel focus-visible:outline-none motion-reduce:transition-none"

function ConsoleNav({
  groups,
  pathname,
  onNavigate,
}: {
  groups: ConsoleNavGroup[]
  pathname: string
  onNavigate?: () => void
}) {
  return (
    <nav aria-label="Console" className="flex-1 overflow-y-auto px-3 pb-4">
      {groups.map((group) => (
        <div key={group.label} className="mt-4 first:mt-0">
          <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.12em] text-on-panel/55 uppercase">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href)
              const Icon = item.icon

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                    className={cn(
                      navLinkClass,
                      active
                        ? "bg-on-panel/10 text-on-panel"
                        : "text-on-panel/70 hover:bg-on-panel/5 hover:text-on-panel"
                    )}
                  >
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 left-0 h-5 w-0.75 -translate-y-1/2 rounded-full bg-saffron-500"
                      />
                    ) : null}
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function ConsoleAccount({ user }: { user: ConsoleUser | null }) {
  const { signOutUser, pending, failed } = useSignOut()

  if (!user) {
    return (
      <div className="mt-auto border-t border-on-panel/10 p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-[12px] font-medium text-on-panel/60">
            Theme
          </span>
          <ThemeToggle tone="panel" />
        </div>
        <p className="text-[13px] text-on-panel/70">
          You are not signed in.{" "}
          <Link
            href="/login"
            className="font-semibold text-on-panel underline decoration-saffron-500 underline-offset-2 hover:text-saffron-500 focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2 focus-visible:ring-offset-panel focus-visible:outline-none"
          >
            Sign in
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div className="mt-auto border-t border-on-panel/10 p-3">
      <div className="mb-3 flex items-center justify-between gap-3 px-2">
        <span className="text-[12px] font-medium text-on-panel/60">Theme</span>
        <ThemeToggle tone="panel" />
      </div>

      <div className="flex items-center gap-3 rounded-lg px-2 py-2">
        <UserAvatar name={user.name} image={user.image} className="size-9" />
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold text-on-panel">
            {user.name}
          </p>
          <p className="truncate text-[12px] text-on-panel/60">{user.email}</p>
        </div>
      </div>

      <p className="px-2 pb-2 text-[12px] text-on-panel/60">
        <span className="inline-flex items-center rounded-full border border-saffron-500/40 bg-saffron-500/10 px-2 py-0.5 text-[11.5px] font-semibold text-saffron-500">
          {roleLabel(user.role)}
        </span>{" "}
        <span className="ml-1">{roleScope(user.role)}</span>
      </p>

      <button
        type="button"
        onClick={signOutUser}
        disabled={pending}
        className={cn(
          navLinkClass,
          "w-full text-left text-on-panel/70 hover:bg-on-panel/5 hover:text-on-panel disabled:opacity-70"
        )}
      >
        {pending ? (
          <Loader2
            className="size-4 shrink-0 animate-spin"
            aria-hidden="true"
          />
        ) : (
          <LogOut className="size-4 shrink-0" aria-hidden="true" />
        )}
        {pending ? "Signing out…" : "Sign out"}
      </button>

      {failed ? (
        <p
          role="alert"
          className="px-3 pt-1 text-[12px] font-medium text-saffron-500"
        >
          Couldn&apos;t sign out. Try again.
        </p>
      ) : null}
    </div>
  )
}

function ConsoleBrand({ tagline }: { tagline: string }) {
  return (
    <Link
      href="/"
      aria-label="RTBS home"
      className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg py-1 focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-4 focus-visible:ring-offset-panel focus-visible:outline-none"
    >
      <span className="relative grid size-9 place-items-center overflow-hidden rounded-[10px] bg-on-panel/10 text-on-panel">
        <TrainTrack
          className="size-4.75"
          strokeWidth={2.1}
          aria-hidden="true"
        />
        <span className="absolute inset-x-0 bottom-0 h-0.75 bg-saffron-500" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="font-heading text-[18px] font-semibold tracking-[-0.02em] text-on-panel">
          RTBS
        </span>
        <span className="text-[11px] font-medium tracking-[0.14em] text-on-panel/55 uppercase">
          {tagline}
        </span>
      </span>
    </Link>
  )
}

function DashboardShell({
  user,
  navRole,
  children,
}: {
  user: ConsoleUser | null
  navRole: Role
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const groups = consoleNav(navRole)
  const tagline = consoleTaglines[navRole]
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const drawerRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!open) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      setOpen(false)
      triggerRef.current?.focus()
    }

    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [open])

  React.useEffect(() => {
    if (!open) return
    drawerRef.current?.querySelector<HTMLElement>("a, button")?.focus()

    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  return (
    <div className="min-h-dvh bg-paper-dim">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-70 focus:rounded-lg focus:bg-forest-800 focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-paper"
      >
        Skip to content
      </a>

      {/* Desktop console navigation */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-66 flex-col bg-panel lg:flex">
        <div className="px-4 pt-4 pb-2">
          <ConsoleBrand tagline={tagline} />
        </div>
        <ConsoleNav groups={groups} pathname={pathname} />
        <ConsoleAccount user={user} />
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-forest-900/10 bg-paper px-5 sm:px-6 lg:hidden">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="console-nav"
          aria-label="Open console navigation"
          className="grid size-11 place-items-center rounded-lg text-forest-900 hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>

        <Link
          href="/"
          aria-label="RTBS home"
          className="font-heading text-[16px] font-semibold text-forest-900 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
        >
          RTBS{" "}
          <span className="font-sans text-[12px] font-medium tracking-[0.12em] text-ink-muted uppercase">
            {tagline}
          </span>
        </Link>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <span className="rounded-full border border-forest-900/15 px-2.5 py-1 text-[11.5px] font-semibold text-forest-900">
              {roleLabel(user.role)}
            </span>
          ) : null}
        </div>
      </div>

      {/* Mobile drawer */}
      {open ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Console navigation"
        >
          <button
            type="button"
            aria-label="Close console navigation"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <div
            ref={drawerRef}
            id="console-nav"
            className="relative flex h-full w-72 max-w-[85vw] flex-col bg-panel shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
              <ConsoleBrand tagline={tagline} />
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  triggerRef.current?.focus()
                }}
                aria-label="Close console navigation"
                className="grid size-11 place-items-center rounded-lg text-on-panel/70 hover:bg-on-panel/10 hover:text-on-panel focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2 focus-visible:ring-offset-panel focus-visible:outline-none"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <ConsoleNav
              groups={groups}
              pathname={pathname}
              onNavigate={() => setOpen(false)}
            />
            <ConsoleAccount user={user} />
          </div>
        </div>
      ) : null}

      <div className="lg:pl-66">
        <main
          id="main"
          className="mx-auto w-full max-w-300 px-5 py-8 sm:px-6 lg:px-10 lg:py-10"
        >
          {children}
        </main>
      </div>
    </div>
  )
}

export { DashboardShell }
