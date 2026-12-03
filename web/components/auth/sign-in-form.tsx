"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"

import {
  FormAlert,
  PasswordField,
  TextField,
} from "@/components/auth/auth-field"
import { AuthSuccess } from "@/components/auth/auth-success"
import { signIn } from "@/lib/auth-client"

type FieldName = "email" | "password"
type Values = Record<FieldName, string>
type Errors = Partial<Record<FieldName, string>>
type Phase = "idle" | "loading" | "success"

const fieldOrder: FieldName[] = ["email", "password"]

const fieldIds: Record<FieldName, string> = {
  email: "signin-email",
  password: "signin-password",
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function validate(values: Values): Errors {
  const errors: Errors = {}
  const email = values.email.trim()

  if (!email) errors.email = "Enter your email address."
  else if (!emailPattern.test(email))
    errors.email = "Enter a valid email address."

  if (!values.password) errors.password = "Enter your password."

  return errors
}

function SignInForm({ redirectTo }: { redirectTo?: string }) {
  const router = useRouter()
  const [values, setValues] = React.useState<Values>({
    email: "",
    password: "",
  })
  const [errors, setErrors] = React.useState<Errors>({})
  const [phase, setPhase] = React.useState<Phase>("idle")
  const [serverError, setServerError] = React.useState<string | null>(null)

  const loading = phase === "loading"

  function update(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setServerError(null)
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return

    setServerError(null)
    const nextErrors = validate(values)
    setErrors(nextErrors)

    const firstInvalid = fieldOrder.find((field) => nextErrors[field])
    if (firstInvalid) {
      document.getElementById(fieldIds[firstInvalid])?.focus()
      return
    }

    setPhase("loading")

    try {
      const { error } = await signIn.email({
        email: values.email.trim(),
        password: values.password,
      })

      if (error) {
        setPhase("idle")

        if (error.status === 429) {
          setServerError("Too many attempts. Wait a few minutes and try again.")
          return
        }

        if (
          error.code === "INVALID_EMAIL_OR_PASSWORD" ||
          error.code === "INVALID_PASSWORD" ||
          error.status === 401
        ) {
          setServerError("Incorrect email or password.")
          return
        }

        if (error.code === "EMAIL_NOT_VERIFIED") {
          setServerError("Verify your email before signing in.")
          return
        }

        setServerError(error.message || "We could not sign you in. Try again.")
        return
      }

      if (redirectTo) {
        router.replace(redirectTo)
        return
      }

      setPhase("success")
    } catch {
      setPhase("idle")
      setServerError(
        "Could not reach the server. Check your connection and try again."
      )
    }
  }

  if (phase === "success") {
    return (
      <AuthSuccess
        title="Signed in"
        action={{ href: "/", label: "Search trains" }}
      >
        Your passenger session is ready. Head back to search and pick up your
        next journey.
      </AuthSuccess>
    )
  }

  return (
    <div>
      <h1 className="font-heading text-[clamp(1.6rem,4vw,2rem)] leading-[1.1] font-semibold tracking-tight text-forest-950">
        Sign in
      </h1>
      <p className="mt-2 max-w-[46ch] text-[14.5px] leading-[1.65] text-ink-muted">
        Use the email and password you registered with.
      </p>

      <form noValidate method="post" onSubmit={handleSubmit} className="mt-7">
        <div className="flex flex-col gap-5">
          <TextField
            id={fieldIds.email}
            name="email"
            type="email"
            inputMode="email"
            label="Email address"
            value={values.email}
            onChange={(value) => update("email", value)}
            placeholder="you@example.com"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            error={errors.email}
            disabled={loading}
          />

          <PasswordField
            id={fieldIds.password}
            name="password"
            label="Password"
            value={values.password}
            onChange={(value) => update("password", value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            error={errors.password}
            disabled={loading}
          />
        </div>

        {serverError ? (
          <div className="mt-5">
            <FormAlert>{serverError}</FormAlert>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          aria-busy={loading || undefined}
          className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest-800 px-5 text-[15px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-75 motion-reduce:transition-none"
        >
          {loading ? (
            <>
              <Loader2
                className="size-4.5 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </button>

        <p role="status" className="sr-only">
          {loading ? "Signing you in." : ""}
        </p>
      </form>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-forest-900/10 pt-3">
        <p className="text-[14px] text-ink-muted">New to RTBS?</p>
        <Link
          href="/register"
          className="inline-flex min-h-11 items-center rounded-md px-1 text-[14px] font-semibold text-forest-800 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
        >
          Create an account
        </Link>
      </div>
    </div>
  )
}

export { SignInForm }
