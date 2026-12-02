"use client"

import * as React from "react"
import Link from "next/link"
import { Menu } from "@base-ui/react/menu"
import { ChevronDown, LayoutDashboard, Loader2, LogOut } from "lucide-react"

import { UserAvatar } from "@/components/shared/user-avatar"
import { useSignOut } from "@/hooks/use-sign-out"
import { dashboardPath, type Role } from "@/lib/roles"
import { cn } from "@/lib/utils"

type UserMenuProps = {
  name: string
  email: string
  role: Role
  image?: string | null
}

const itemClass =
  "flex min-h-11 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-[14.5px] font-medium text-forest-900 outline-none select-none data-[highlighted]:bg-forest-900/6 data-[disabled]:opacity-60"

function UserMenu({ name, email, role, image }: UserMenuProps) {
  const [open, setOpen] = React.useState(false)
  const { signOutUser, pending, failed } = useSignOut()

  async function handleSignOut() {
    const signedOut = await signOutUser()
    if (signedOut) setOpen(false)
  }

  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger
        className="group flex h-11 max-w-60 items-center gap-2.5 rounded-lg border border-forest-900/12 bg-paper py-1 pr-2.5 pl-1.5 text-[14.5px] font-medium text-forest-900 transition-colors hover:bg-forest-900/5 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none data-[pressed]:bg-forest-900/5 motion-reduce:transition-none"
        aria-label={`Account menu for ${name}`}
      >
        <UserAvatar name={name} image={image} className="size-8" />
        <span className="min-w-0 truncate">{name}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-ink-muted transition-transform group-data-[popup-open]:rotate-180 motion-reduce:transition-none"
        />
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="end" className="z-60">
          <Menu.Popup className="w-72 max-w-[calc(100vw-2rem)] origin-(--transform-origin) rounded-xl border border-forest-900/12 bg-paper p-1.5 shadow-[0_18px_40px_-18px_rgba(7,33,26,0.45)] transition-[opacity,transform] duration-150 data-[starting-style]:scale-97 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 motion-reduce:transition-none">
            <div className="px-2.5 pt-2 pb-2.5">
              <p className="truncate text-[14.5px] font-semibold text-forest-900">
                {name}
              </p>
              <p className="mt-0.5 truncate text-[13px] text-ink-muted">
                {email}
              </p>
            </div>

            <Menu.Separator className="mx-1 my-1 h-px bg-forest-900/10" />

            <Menu.LinkItem
              render={<Link href={dashboardPath(role)} />}
              closeOnClick
              className={itemClass}
            >
              <LayoutDashboard
                className="size-4 shrink-0 text-ink-muted"
                aria-hidden="true"
              />
              Dashboard
            </Menu.LinkItem>

            <Menu.Item
              closeOnClick={false}
              onClick={handleSignOut}
              disabled={pending}
              className={cn(itemClass, "w-full text-left")}
            >
              {pending ? (
                <Loader2
                  className="size-4 shrink-0 animate-spin text-ink-muted"
                  aria-hidden="true"
                />
              ) : (
                <LogOut
                  className="size-4 shrink-0 text-ink-muted"
                  aria-hidden="true"
                />
              )}
              {pending ? "Signing out…" : "Sign out"}
            </Menu.Item>

            {failed ? (
              <p
                role="alert"
                className="px-2.5 pt-1 pb-1.5 text-[12.5px] font-medium text-alert"
              >
                Couldn&apos;t sign out. Try again.
              </p>
            ) : null}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

export { UserMenu }
