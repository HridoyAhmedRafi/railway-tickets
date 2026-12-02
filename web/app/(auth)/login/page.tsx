import type { Metadata } from "next"

import { AuthShell } from "@/components/auth/auth-shell"
import { SignInForm } from "@/components/auth/sign-in-form"

export const metadata: Metadata = {
  title: "Sign in — RTBS",
  description:
    "Sign in to your RTBS passenger account to manage bookings and book your next train journey across Bangladesh.",
}

export default function LoginPage() {
  return (
    <AuthShell mode="sign-in">
      <SignInForm />
    </AuthShell>
  )
}
