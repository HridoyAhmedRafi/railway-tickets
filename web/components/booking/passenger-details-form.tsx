"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Loader2, TriangleAlert } from "lucide-react"

import { createBooking } from "@/app/booking/actions"
import { useSession } from "@/lib/auth-client"
import type { Booking } from "@/lib/bookings-api"
import { bdt } from "@/lib/trip"

type Gender = "male" | "female" | "other"
type PassengerRow = { name: string; age: string; gender: Gender | "" }
type FieldName = "name" | "age" | "gender"
type RowErrors = Partial<Record<FieldName, string>>
type Errors = Record<number, RowErrors>

const genders: { value: Gender; label: string }[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
]

const controlClass =
  "h-11 w-full rounded-lg border border-forest-900/30 bg-paper px-3 text-[14.5px] text-ink placeholder:text-ink-muted outline-none transition-[border-color,box-shadow] focus:border-forest-600 focus:ring-2 focus:ring-forest-600/25 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-alert aria-invalid:focus:ring-alert/25 motion-reduce:transition-none"

function emptyRows(count: number): PassengerRow[] {
  return Array.from({ length: count }, () => ({
    name: "",
    age: "",
    gender: "",
  }))
}

function validate(rows: PassengerRow[]): Errors {
  const errors: Errors = {}

  rows.forEach((row, index) => {
    const rowErrors: RowErrors = {}
    const name = row.name.trim()

    if (!name) rowErrors.name = "Enter the passenger's full name."
    else if (name.length > 100) {
      rowErrors.name = "Name must be 100 characters or fewer."
    }

    const age = Number(row.age)

    if (!row.age.trim() || !Number.isInteger(age) || age < 1 || age > 120) {
      rowErrors.age = "Enter a whole age from 1 to 120."
    }

    if (!row.gender) rowErrors.gender = "Choose a gender."

    if (Object.keys(rowErrors).length) errors[index] = rowErrors
  })

  return errors
}

function FieldShell({
  id,
  label,
  error,
  children,
}: {
  id: string
  label: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="text-[12.5px] font-semibold text-forest-900"
      >
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p
          id={`${id}-error`}
          className="mt-1.5 flex items-start gap-1.5 text-[12.5px] font-medium text-alert"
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

function fieldId(index: number, field: FieldName): string {
  return `passenger-${index}-${field}`
}

function PassengerDetailsForm({
  trainId,
  journeyDate,
  passengers,
  returnTo,
}: {
  trainId: string
  journeyDate: string | null
  passengers: number
  returnTo: string
}) {
  const router = useRouter()
  const { data: session, isPending } = useSession()
  const [rows, setRows] = React.useState<PassengerRow[]>(() =>
    emptyRows(passengers)
  )
  const [errors, setErrors] = React.useState<Errors>({})
  const [booking, setBooking] = React.useState<Booking | null>(null)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(false)

  function update(index: number, field: FieldName, value: string) {
    setRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row
      )
    )
    setFormError(null)
    setErrors((current) => {
      if (!current[index]?.[field]) return current
      const next = { ...current, [index]: { ...current[index] } }
      delete next[index][field]
      return next
    })
  }

  function focusFirstError(nextErrors: Errors) {
    const firstRow = Object.keys(nextErrors)
      .map(Number)
      .sort((a, b) => a - b)[0]

    if (firstRow === undefined) return

    const fields: FieldName[] = ["name", "age", "gender"]
    const firstField = fields.find((field) => nextErrors[firstRow]?.[field])

    if (firstField) {
      document.getElementById(fieldId(firstRow, firstField))?.focus()
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isPending || pending || booking) return

    setFormError(null)

    if (!session?.user) {
      router.push(`/login?redirect=${encodeURIComponent(returnTo)}`)
      return
    }

    const nextErrors = validate(rows)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length) {
      focusFirstError(nextErrors)
      return
    }

    if (!journeyDate) {
      setFormError(
        "Choose a journey date from the search page before saving this booking."
      )
      return
    }

    setPending(true)

    const result = await createBooking({
      trainId,
      journeyDate,
      passengers: rows.map((row) => ({
        name: row.name.trim(),
        age: Number(row.age),
        gender: row.gender as Gender,
      })),
    })

    setPending(false)

    if (!result.ok) {
      setFormError(result.message)
      return
    }

    setBooking(result.booking)
  }

  const passengerLabel = `${passengers} ${
    passengers === 1 ? "passenger" : "passengers"
  }`

  return (
    <section
      aria-labelledby="passenger-details-heading"
      className="mt-5 rounded-2xl border border-forest-900/12 bg-paper p-5 shadow-[0_18px_44px_-38px_rgba(7,33,26,0.5)] sm:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="passenger-details-heading"
            className="font-heading text-[22px] font-semibold tracking-[-0.01em] text-forest-900"
          >
            Passenger details
          </h2>
          <p className="mt-1 max-w-[62ch] text-[13.5px] leading-[1.6] text-ink-muted">
            Add the full name, age, and gender for every passenger travelling on
            this ticket.
          </p>
        </div>
        <span className="rounded-full bg-forest-800/8 px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-forest-800 uppercase">
          {passengerLabel}
        </span>
      </div>

      {booking ? (
        <div
          role="status"
          className="mt-6 rounded-xl border border-forest-600/30 bg-forest-800/5 p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 size-5 shrink-0 text-forest-700"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <h3 className="font-heading text-[19px] font-semibold text-forest-900">
                Booking saved
              </h3>
              <p className="mt-1 text-[13.5px] leading-[1.6] text-ink-muted">
                Your passenger details are saved and the seats are held while
                the booking is unpaid. Payment comes next.
              </p>

              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                    Booking ID
                  </dt>
                  <dd className="mt-1 font-mono text-[13px] font-semibold break-all text-forest-900">
                    {booking.id}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                    PNR
                  </dt>
                  <dd className="mt-1 font-mono text-[13px] font-semibold tracking-[0.08em] text-forest-900">
                    {booking.pnr}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                    Status
                  </dt>
                  <dd className="mt-1 text-[14px] font-medium text-forest-900">
                    {booking.status === "pending_payment"
                      ? "Unpaid"
                      : booking.status}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                    Total
                  </dt>
                  <dd className="mt-1 text-[14px] font-medium text-forest-900 tabular-nums">
                    {bdt(booking.totalMinor)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="mt-6">
          <div className="flex flex-col gap-4">
            {rows.map((row, index) => {
              const rowErrors = errors[index] ?? {}

              return (
                <fieldset
                  key={index}
                  className="rounded-xl border border-forest-900/12 bg-paper-dim/30 p-4 sm:p-5"
                >
                  <legend className="px-1 text-[11px] font-semibold tracking-[0.1em] text-forest-800 uppercase">
                    Passenger {index + 1}
                  </legend>

                  <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem_10rem]">
                    <FieldShell
                      id={fieldId(index, "name")}
                      label="Full name"
                      error={rowErrors.name}
                    >
                      <input
                        id={fieldId(index, "name")}
                        name={fieldId(index, "name")}
                        type="text"
                        value={row.name}
                        onChange={(event) =>
                          update(index, "name", event.target.value)
                        }
                        placeholder="Passenger's full name"
                        autoComplete="off"
                        maxLength={100}
                        aria-invalid={rowErrors.name ? true : undefined}
                        aria-describedby={
                          rowErrors.name
                            ? `${fieldId(index, "name")}-error`
                            : undefined
                        }
                        className={controlClass}
                      />
                    </FieldShell>

                    <FieldShell
                      id={fieldId(index, "age")}
                      label="Age"
                      error={rowErrors.age}
                    >
                      <input
                        id={fieldId(index, "age")}
                        name={fieldId(index, "age")}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={120}
                        step={1}
                        value={row.age}
                        onChange={(event) =>
                          update(index, "age", event.target.value)
                        }
                        placeholder="e.g. 32"
                        autoComplete="off"
                        aria-invalid={rowErrors.age ? true : undefined}
                        aria-describedby={
                          rowErrors.age
                            ? `${fieldId(index, "age")}-error`
                            : undefined
                        }
                        className={controlClass}
                      />
                    </FieldShell>

                    <FieldShell
                      id={fieldId(index, "gender")}
                      label="Gender"
                      error={rowErrors.gender}
                    >
                      <select
                        id={fieldId(index, "gender")}
                        name={fieldId(index, "gender")}
                        value={row.gender}
                        onChange={(event) =>
                          update(index, "gender", event.target.value)
                        }
                        aria-invalid={rowErrors.gender ? true : undefined}
                        aria-describedby={
                          rowErrors.gender
                            ? `${fieldId(index, "gender")}-error`
                            : undefined
                        }
                        className={`${controlClass} pr-8`}
                      >
                        <option value="">Select</option>
                        {genders.map((gender) => (
                          <option key={gender.value} value={gender.value}>
                            {gender.label}
                          </option>
                        ))}
                      </select>
                    </FieldShell>
                  </div>
                </fieldset>
              )
            })}
          </div>

          <div className="mt-5 flex flex-col gap-4 border-t border-forest-900/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-[52ch] text-[12.5px] leading-[1.6] text-ink-muted">
              {isPending
                ? "Checking your sign-in…"
                : pending
                  ? "Saving your booking…"
                  : session?.user
                    ? `Signed in as ${session.user.email}.`
                    : "You'll be asked to sign in before booking. We'll bring you back to this page."}
            </p>

            <button
              type="submit"
              disabled={isPending || pending}
              aria-busy={isPending || pending || undefined}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-forest-800 px-6 text-[14px] font-semibold text-paper transition-colors hover:bg-forest-700 focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-75 motion-reduce:transition-none"
            >
              {isPending ? (
                <>
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Checking…
                </>
              ) : pending ? (
                <>
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Saving…
                </>
              ) : (
                "Book"
              )}
            </button>
          </div>

          {formError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-lg border border-alert/30 bg-alert/5 px-3.5 py-3 text-[13px] leading-normal font-medium text-alert"
            >
              <TriangleAlert
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <p>{formError}</p>
            </div>
          ) : null}
        </form>
      )}
    </section>
  )
}

export { PassengerDetailsForm }
