import type { Metadata } from "next"

import { AuthShell } from "@/components/auth/auth-shell"
import { SignInForm } from "@/components/auth/sign-in-form"

export const metadata: Metadata = {
  title: "Sign in — RTBS",
  description:
    "Sign in to your RTBS passenger account to manage bookings and book your next train journey across Bangladesh.",
}

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/**
 * Only same-origin app paths are accepted, so a crafted link cannot send a
 * freshly signed-in passenger to another site.
 */
function safeRedirect(value: string | undefined): string | undefined {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return undefined
  }

  if (
    value.includes("\\") ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return undefined
  }

  if (value.startsWith("/login") || value.startsWith("/register")) {
    return undefined
  }

  return value
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const redirectTo = safeRedirect(first(params.redirect))

  return (
    <AuthShell mode="sign-in">
      <SignInForm redirectTo={redirectTo} />
    </AuthShell>
  )
}
