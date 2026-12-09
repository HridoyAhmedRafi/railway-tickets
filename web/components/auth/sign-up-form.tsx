"use client"

import * as React from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"

import {
  FormAlert,
  PasswordField,
  TextField,
} from "@/components/auth/auth-field"
import { AuthSuccess } from "@/components/auth/auth-success"
import { signUp } from "@/lib/auth-client"

type FieldName = "name" | "email" | "password" | "image"
type Values = Record<FieldName, string>
type Errors = Partial<Record<FieldName, string>>
type Phase = "idle" | "loading" | "success"

const fieldOrder: FieldName[] = ["name", "email", "password", "image"]

const fieldIds: Record<FieldName, string> = {
  name: "signup-name",
  email: "signup-email",
  password: "signup-password",
  image: "signup-image",
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function validate(values: Values): Errors {
  const errors: Errors = {}
  const name = values.name.trim()
  const email = values.email.trim()
  const image = values.image.trim()

  if (!name) errors.name = "Enter your full name."
  else if (name.length < 2) errors.name = "Enter at least 2 characters."
  else if (name.length > 80) errors.name = "Use 80 characters or fewer."

  if (!email) errors.email = "Enter your email address."
  else if (!emailPattern.test(email))
    errors.email = "Enter a valid email address."

  if (!values.password) errors.password = "Create a password."
  else if (values.password.length < 8)
    errors.password = "Use at least 8 characters."
  else if (values.password.length > 128)
    errors.password = "Use 128 characters or fewer."

  if (image) {
    let valid = false
    try {
      const url = new URL(image)
      valid = url.protocol === "http:" || url.protocol === "https:"
    } catch {
      valid = false
    }
    if (!valid) {
      errors.image = "Enter a full URL that starts with http:// or https://."
    }
  }

  return errors
}

function SignUpForm() {
  const [values, setValues] = React.useState<Values>({
    name: "",
    email: "",
    password: "",
    image: "",
  })
  const [errors, setErrors] = React.useState<Errors>({})
  const [phase, setPhase] = React.useState<Phase>("idle")
  const [serverError, setServerError] = React.useState<string | null>(null)

  const loading = phase === "loading"

  function focusField(field: FieldName) {
    // Wait for React to re-enable the inputs before moving focus.
    window.requestAnimationFrame(() => {
      document.getElementById(fieldIds[field])?.focus()
    })
  }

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
      const { error } = await signUp.email({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        image: values.image.trim() || undefined,
      })

      if (error) {
        setPhase("idle")

        if (
          error.code === "USER_ALREADY_EXISTS" ||
          error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
        ) {
          setErrors({ email: "An account with this email already exists." })
          focusField("email")
          return
        }

        if (error.code === "INVALID_EMAIL") {
          setErrors({ email: "Enter a valid email address." })
          focusField("email")
          return
        }

        if (error.code === "PASSWORD_TOO_SHORT") {
          setErrors({ password: "Use at least 8 characters." })
          focusField("password")
          return
        }

        if (error.code === "PASSWORD_TOO_LONG") {
          setErrors({ password: "Use 128 characters or fewer." })
          focusField("password")
          return
        }

        if (error.status === 429) {
          setServerError("Too many attempts. Wait a few minutes and try again.")
          return
        }

        setServerError(
          error.message || "We could not create your account. Try again."
        )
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
        title="Account created"
        action={{ href: "/search", label: "Search trains" }}
        secondaryAction={{ href: "/dashboard", label: "Go to dashboard" }}
      >
        Your passenger account for{" "}
        <span className="font-semibold text-ink">{values.email.trim()}</span> is
        ready. You are signed in — search a route to start booking, or open your
        dashboard to see your bookings.
      </AuthSuccess>
    )
  }

  return (
    <div>
      <h1 className="font-heading text-[clamp(1.6rem,4vw,2rem)] leading-[1.1] font-semibold tracking-tight text-forest-950">
        Create your account
      </h1>
      <p className="mt-2 max-w-[46ch] text-[14.5px] leading-[1.65] text-ink-muted">
        New passengers start here. It takes a minute.
      </p>

      <form noValidate method="post" onSubmit={handleSubmit} className="mt-7">
        <div className="flex flex-col gap-5">
          <TextField
            id={fieldIds.name}
            name="name"
            label="Full name"
            value={values.name}
            onChange={(value) => update("name", value)}
            placeholder="Rahim Uddin"
            autoComplete="name"
            error={errors.name}
            disabled={loading}
          />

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
            placeholder="Create a password"
            autoComplete="new-password"
            hint={errors.password ? undefined : "At least 8 characters."}
            error={errors.password}
            disabled={loading}
          />

          <TextField
            id={fieldIds.image}
            name="image"
            type="url"
            inputMode="url"
            label="Image URL"
            optional
            value={values.image}
            onChange={(value) => update("image", value)}
            placeholder="https://example.com"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            hint="Optional. A direct link to a photo."
            error={errors.image}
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
              Creating account…
            </>
          ) : (
            "Create account"
          )}
        </button>

        <p role="status" className="sr-only">
          {loading ? "Creating your account." : ""}
        </p>
      </form>

      <div className="mt-7 flex items-center justify-between gap-4 border-t border-forest-900/10 pt-3">
        <p className="text-[14px] text-ink-muted">Already have an account?</p>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-md px-1 text-[14px] font-semibold text-forest-800 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
        >
          Sign in
        </Link>
      </div>
    </div>
  )
}

export { SignUpForm }
