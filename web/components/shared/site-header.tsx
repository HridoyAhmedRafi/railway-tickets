"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, TrainTrack, X } from "lucide-react"

import { cn } from "@/lib/utils"

const navItems = [
  { href: "/", label: "Home" },
  { href: "/bookings", label: "My bookings" },
]

const linkClass =
  "rounded-md px-3 py-3 text-[14.5px] font-medium transition-colors hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper motion-reduce:transition-none"

const actionBase =
  "inline-flex h-11 items-center justify-center rounded-lg text-[14.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-paper motion-reduce:transition-none md:h-11"

const primaryActionClass = cn(
  actionBase,
  "bg-forest-800 px-5 font-semibold text-paper hover:bg-forest-700 focus-visible:ring-forest-700"
)

const secondaryActionClass = cn(
  actionBase,
  "px-4 font-medium text-ink-muted hover:bg-forest-900/5 hover:text-forest-900 focus-visible:ring-forest-600 max-md:h-12 max-md:border max-md:border-forest-900/25 max-md:px-5 max-md:text-[15px] max-md:text-forest-900"
)

function SiteHeader() {
  const pathname = usePathname()
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const panelRef = React.useRef<HTMLDivElement>(null)
  const panelId = "site-menu"

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href)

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
    panelRef.current?.querySelector<HTMLElement>("a")?.focus()
  }, [open])

  return (
    <header className="sticky top-0 z-50 border-b border-forest-900/10 bg-paper/90 backdrop-blur-md">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-60 focus:rounded-lg focus:bg-forest-800 focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-paper"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-16 max-w-300 items-center gap-2 px-5 sm:px-6 md:h-18 lg:px-8">
        <Link
          href="/"
          aria-label="RTBS home"
          className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg py-1 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-4 focus-visible:ring-offset-paper focus-visible:outline-none"
        >
          <span className="relative grid size-9 place-items-center overflow-hidden rounded-[10px] bg-forest-800 text-paper">
            <TrainTrack
              className="size-4.75"
              strokeWidth={2.1}
              aria-hidden="true"
            />
            <span className="absolute inset-x-0 bottom-0 h-0.75 bg-saffron-500" />
          </span>
          <span className="font-heading text-[19px] font-semibold tracking-[-0.02em] text-forest-900">
            RTBS
          </span>
        </Link>

        <nav
          aria-label="Main"
          className="ml-5 hidden items-center gap-0.5 md:flex"
        >
          {navItems.map((item) => {
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  linkClass,
                  active ? "text-forest-900" : "text-ink-muted"
                )}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={cn(
                    "mx-auto mt-1 block h-0.5 w-4 rounded-full bg-forest-800 transition-opacity motion-reduce:transition-none",
                    active ? "opacity-100" : "opacity-0"
                  )}
                />
              </Link>
            )
          })}
        </nav>

        <div className="ml-auto hidden items-center gap-1.5 md:flex">
          <Link href="/sign-in" className={secondaryActionClass}>
            Sign in
          </Link>
          <Link href="/sign-up" className={primaryActionClass}>
            Get started
          </Link>
        </div>

        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? "Close menu" : "Open menu"}
          className="ml-auto grid size-11 place-items-center rounded-lg text-forest-900 hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none md:hidden"
        >
          {open ? (
            <X className="size-5" aria-hidden="true" />
          ) : (
            <Menu className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div
        ref={panelRef}
        id={panelId}
        hidden={!open}
        className="border-t border-forest-900/10 bg-paper md:hidden"
      >
        <nav
          aria-label="Mobile"
          className="mx-auto flex max-w-300 flex-col px-5 pt-2 pb-5 sm:px-6"
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              onClick={() => setOpen(false)}
              className="relative rounded-md py-3.5 pl-3.5 text-[15px] font-medium text-ink-muted focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none aria-[current=page]:text-forest-900"
            >
              {isActive(item.href) ? (
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 left-0 h-5 w-0.75 -translate-y-1/2 rounded-full bg-saffron-500"
                />
              ) : null}
              {item.label}
            </Link>
          ))}
          <div className="mt-3 grid gap-2">
            <Link
              href="/sign-in"
              onClick={() => setOpen(false)}
              className={secondaryActionClass}
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              onClick={() => setOpen(false)}
              className={primaryActionClass}
            >
              Get started
            </Link>
          </div>
        </nav>
      </div>
    </header>
  )
}

export { SiteHeader }
