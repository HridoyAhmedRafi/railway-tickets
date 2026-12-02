import type { Metadata } from "next"

export const metadata: Metadata = {
  title: {
    default: "Dashboard · RTBS Operations",
    template: "%s · RTBS Operations",
  },
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
