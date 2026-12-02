import type { Metadata } from "next"

import { AuthShell } from "@/components/auth/auth-shell"
import { SignUpForm } from "@/components/auth/sign-up-form"

export const metadata: Metadata = {
  title: "Create your account — RTBS",
  description:
    "Create an RTBS passenger account to search trains across Bangladesh, choose your seats, and pay in BDT with no booking fees.",
}

export default function RegisterPage() {
  return (
    <AuthShell mode="sign-up">
      <SignUpForm />
    </AuthShell>
  )
}
