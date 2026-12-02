"use client"

import * as React from "react"
import { Eye, EyeOff, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"

const controlClass =
  "h-12 w-full rounded-lg border border-forest-900/55 bg-paper px-3.5 text-[15px] text-ink placeholder:text-ink-muted transition-[border-color,box-shadow] outline-none focus:border-forest-600 focus:ring-2 focus:ring-forest-600/25 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-alert aria-invalid:focus:ring-alert/25 motion-reduce:transition-none"

type BaseFieldProps = {
  id: string
  name: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
  optional?: boolean
  disabled?: boolean
  placeholder?: string
  autoComplete?: string
}

type TextFieldProps = BaseFieldProps & {
  type?: "text" | "email" | "url"
  inputMode?: React.ComponentProps<"input">["inputMode"]
  spellCheck?: boolean
  autoCapitalize?: React.ComponentProps<"input">["autoCapitalize"]
}

function describedBy(id: string, hint?: string, error?: string) {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
  const value = ids.filter(Boolean).join(" ")
  return value || undefined
}

function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-lg border border-alert/25 bg-alert/5 px-3.5 py-3 text-[13.5px] leading-normal font-medium text-alert"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  )
}

function FieldFrame({
  id,
  label,
  optional,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  optional?: boolean
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="flex items-baseline gap-1.5 text-[13px] font-semibold text-forest-900"
      >
        {label}
        {optional ? (
          <span className="text-[12px] font-normal text-ink-muted">
            Optional
          </span>
        ) : null}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint ? (
        <p
          id={`${id}-hint`}
          className="mt-1.5 text-[12.5px] leading-normal text-ink-muted"
        >
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-error`}
          className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-alert"
        >
          <TriangleAlert
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          {error}
        </p>
      ) : null}
    </div>
  )
}

function TextField({
  id,
  name,
  label,
  value,
  onChange,
  error,
  hint,
  optional,
  disabled,
  placeholder,
  autoComplete,
  type = "text",
  inputMode,
  spellCheck,
  autoCapitalize,
}: TextFieldProps) {
  return (
    <FieldFrame
      id={id}
      label={label}
      optional={optional}
      hint={hint}
      error={error}
    >
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={!optional}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        spellCheck={spellCheck}
        autoCapitalize={autoCapitalize}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={controlClass}
      />
    </FieldFrame>
  )
}

function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  error,
  hint,
  disabled,
  placeholder,
  autoComplete,
}: BaseFieldProps) {
  const [visible, setVisible] = React.useState(false)

  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
          disabled={disabled}
          placeholder={placeholder}
          autoComplete={autoComplete}
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className={cn(controlClass, "pr-12")}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          disabled={disabled}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-ink-muted transition-colors hover:text-forest-800 focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:outline-none focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        >
          {visible ? (
            <EyeOff className="size-4.5" aria-hidden="true" />
          ) : (
            <Eye className="size-4.5" aria-hidden="true" />
          )}
        </button>
      </div>
    </FieldFrame>
  )
}

export { FormAlert, PasswordField, TextField }
