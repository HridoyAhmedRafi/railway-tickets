import type { ComponentType, SVGProps } from "react"
import {
  CalendarClock,
  ChartLine,
  CreditCard,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  Route as RouteIcon,
  ScrollText,
  Ticket,
  TrainFront,
  Users,
} from "lucide-react"

import { dashboardPath, type Role } from "@/lib/roles"

type ConsoleIcon = ComponentType<SVGProps<SVGSVGElement>>

type ConsoleSection = {
  segment: string
  label: string
  icon: ConsoleIcon
}

type ConsoleNavItem = {
  href: string
  label: string
  icon: ConsoleIcon
  exact?: boolean
}

type ConsoleNavGroup = {
  label: string
  items: ConsoleNavItem[]
}

/**
 * Nav lists follow `docs/design/DESIGN-PROMPTS.md` §4 (Step 02): admins get the
 * full set, operators get trains/routes/schedules/bookings/reports, and
 * passengers only get their own bookings.
 */
const sections = {
  dashboard: {
    segment: "",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  chat: { segment: "chat", label: "Chat", icon: MessageCircle },
  users: { segment: "users", label: "Users", icon: Users },
  stations: { segment: "stations", label: "Stations", icon: MapPin },
  trains: { segment: "trains", label: "Trains", icon: TrainFront },
  routes: { segment: "routes", label: "Routes", icon: RouteIcon },
  schedules: {
    segment: "schedules",
    label: "Schedules",
    icon: CalendarClock,
  },
  bookings: { segment: "bookings", label: "Bookings", icon: Ticket },
  payments: { segment: "payments", label: "Payments", icon: CreditCard },
  reports: { segment: "reports", label: "Reports", icon: ChartLine },
  audit: { segment: "audit", label: "Audit", icon: ScrollText },
  myBookings: { segment: "bookings", label: "My bookings", icon: Ticket },
} satisfies Record<string, ConsoleSection>

const navLayouts: Record<
  Role,
  { label: string; sections: ConsoleSection[] }[]
> = {
  admin: [
    { label: "Overview", sections: [sections.dashboard, sections.chat] },
    { label: "Access", sections: [sections.users] },
    {
      label: "Catalog",
      sections: [
        sections.stations,
        sections.trains,
        sections.routes,
        sections.schedules,
      ],
    },
    { label: "Operations", sections: [sections.bookings, sections.payments] },
    { label: "Insights", sections: [sections.reports, sections.audit] },
  ],
  train_operator: [
    { label: "Overview", sections: [sections.dashboard, sections.chat] },
    {
      label: "Operations",
      sections: [
        sections.trains,
        sections.routes,
        sections.schedules,
        sections.bookings,
      ],
    },
    { label: "Insights", sections: [sections.reports] },
  ],
  passenger: [
    { label: "Overview", sections: [sections.dashboard, sections.chat] },
    { label: "Travel", sections: [sections.myBookings] },
  ],
}

/** Builds the console nav for a role with role-scoped hrefs. */
function consoleNav(role: Role): ConsoleNavGroup[] {
  const base = dashboardPath(role)

  return navLayouts[role].map((group) => ({
    label: group.label,
    items: group.sections.map((section) => ({
      href: section.segment ? `${base}/${section.segment}` : base,
      label: section.label,
      icon: section.icon,
      exact: section.segment === "",
    })),
  }))
}

/** Returns the nav label for a path below a role console, or null. */
function consoleSectionLabel(role: Role, section: string): string | null {
  const suffix = section.replace(/^\/+|\/+$/g, "")
  if (!suffix) return null

  const href = `${dashboardPath(role)}/${suffix}`

  for (const group of consoleNav(role)) {
    for (const item of group.items) {
      if (item.href === href) return item.label
    }
  }

  return null
}

export { consoleNav, consoleSectionLabel }
export type { ConsoleNavGroup, ConsoleNavItem }
