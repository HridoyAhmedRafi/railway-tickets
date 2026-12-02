"use client"

import * as React from "react"
import { Info, Plus } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type FieldName =
  | "name"
  | "number"
  | "origin"
  | "destination"
  | "departureTime"
  | "arrivalTime"
  | "fare"
  | "capacity"

type Values = Record<FieldName, string>
type Errors = Partial<Record<FieldName, string>>

type SubmittedTrain = {
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  fareMinor: number
  capacity: number
}

type TextFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
  type?: React.HTMLInputTypeAttribute
  inputMode?: React.ComponentProps<"input">["inputMode"]
  placeholder?: string
  min?: number
  max?: number
  step?: number
}

const emptyValues: Values = {
  name: "",
  number: "",
  origin: "",
  destination: "",
  departureTime: "",
  arrivalTime: "",
  fare: "",
  capacity: "",
}

const fieldOrder: FieldName[] = [
  "name",
  "number",
  "origin",
  "destination",
  "departureTime",
  "arrivalTime",
  "fare",
  "capacity",
]

const fieldLabels: Record<FieldName, string> = {
  name: "Train name",
  number: "Train number",
  origin: "Origin station",
  destination: "Destination station",
  departureTime: "Departure time",
  arrivalTime: "Arrival time",
  fare: "Fare per seat (BDT)",
  capacity: "Total seats",
}

function validate(values: Values): Errors {
  const errors: Errors = {}
  const text = (value: string) => value.trim()

  if (!text(values.name)) errors.name = "Enter the train name."
  if (!text(values.number)) errors.number = "Enter the train number."
  if (!text(values.origin)) errors.origin = "Enter the origin station."
  if (!text(values.destination)) {
    errors.destination = "Enter the destination station."
  } else if (
    text(values.origin) &&
    text(values.origin).toLowerCase() === text(values.destination).toLowerCase()
  ) {
    errors.destination = "Destination must be different from origin."
  }

  if (!values.departureTime) {
    errors.departureTime = "Choose a departure time."
  }

  if (!values.arrivalTime) {
    errors.arrivalTime = "Choose an arrival time."
  }

  const fare = Number(values.fare)

  if (!values.fare.trim() || !Number.isInteger(fare) || fare <= 0) {
    errors.fare = "Enter a whole number of BDT greater than 0."
  }

  const capacity = Number(values.capacity)

  if (
    !values.capacity.trim() ||
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 1000
  ) {
    errors.capacity = "Enter between 1 and 1000 seats."
  }

  return errors
}

function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  type = "text",
  inputMode,
  placeholder,
  min,
  max,
  step,
}: TextFieldProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className="text-[13px] font-semibold text-forest-900">
        {label}
      </Label>
      <Input
        id={id}
        type={type}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="h-11 border-forest-900/20 bg-paper px-3 text-[14px] text-ink placeholder:text-ink-muted focus-visible:border-forest-700 focus-visible:ring-forest-600/25"
      />
      {error ? (
        <p id={`${id}-error`} className="text-[12.5px] font-medium text-alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12.5px] text-ink-muted">{hint}</p>
      ) : null}
    </div>
  )
}

/** UI-only add-train form. It does not call the API or persist anything yet. */
function AddTrainForm() {
  const [values, setValues] = React.useState<Values>(emptyValues)
  const [errors, setErrors] = React.useState<Errors>({})
  const [submitted, setSubmitted] = React.useState<SubmittedTrain | null>(null)

  function update(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setSubmitted(null)
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const nextErrors = validate(values)
    setErrors(nextErrors)

    const firstInvalid = fieldOrder.find((field) => nextErrors[field])

    if (firstInvalid) {
      document.getElementById(`train-${firstInvalid}`)?.focus()
      setSubmitted(null)
      return
    }

    setSubmitted({
      name: values.name.trim(),
      number: values.number.trim(),
      origin: values.origin.trim(),
      destination: values.destination.trim(),
      departureTime: values.departureTime,
      arrivalTime: values.arrivalTime,
      fareMinor: Math.round(Number(values.fare) * 100),
      capacity: Number(values.capacity),
    })
  }

  function clear() {
    setValues(emptyValues)
    setErrors({})
    setSubmitted(null)
  }

  return (
    <>
      <Card className="mt-8 max-w-3xl bg-paper text-ink ring-forest-900/12">
        <CardHeader>
          <CardTitle className="font-heading text-[18px] font-semibold text-forest-900">
            Add a train
          </CardTitle>
          <CardDescription className="text-[13.5px] leading-[1.55] text-ink-muted">
            Enter the details for a train in your fleet. Fares are stored as
            integer poisha on the server.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Alert
            className="mb-6 border-saffron-600/30 bg-saffron-500/10 text-forest-900"
            role="note"
          >
            <Info aria-hidden="true" />
            <AlertTitle>Saving is not connected yet</AlertTitle>
            <AlertDescription className="text-ink-muted">
              This form checks the details locally. Submitting does not call the
              API or write anything to the database.
            </AlertDescription>
          </Alert>

          <form
            id="add-train-form"
            onSubmit={handleSubmit}
            noValidate
            className="grid gap-5"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="train-name"
                label={fieldLabels.name}
                value={values.name}
                onChange={(value) => update("name", value)}
                error={errors.name}
                placeholder="Subarna Express"
              />
              <TextField
                id="train-number"
                label={fieldLabels.number}
                value={values.number}
                onChange={(value) => update("number", value)}
                error={errors.number}
                placeholder="EX-102"
              />
              <TextField
                id="train-origin"
                label={fieldLabels.origin}
                value={values.origin}
                onChange={(value) => update("origin", value)}
                error={errors.origin}
                placeholder="Dhaka"
              />
              <TextField
                id="train-destination"
                label={fieldLabels.destination}
                value={values.destination}
                onChange={(value) => update("destination", value)}
                error={errors.destination}
                placeholder="Chattogram"
              />
              <TextField
                id="train-departureTime"
                label={fieldLabels.departureTime}
                value={values.departureTime}
                onChange={(value) => update("departureTime", value)}
                error={errors.departureTime}
                type="time"
              />
              <TextField
                id="train-arrivalTime"
                label={fieldLabels.arrivalTime}
                value={values.arrivalTime}
                onChange={(value) => update("arrivalTime", value)}
                error={errors.arrivalTime}
                type="time"
              />
              <TextField
                id="train-fare"
                label={fieldLabels.fare}
                value={values.fare}
                onChange={(value) => update("fare", value)}
                error={errors.fare}
                hint="Example: 120 BDT becomes 12000 poisha."
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                placeholder="120"
              />
              <TextField
                id="train-capacity"
                label={fieldLabels.capacity}
                value={values.capacity}
                onChange={(value) => update("capacity", value)}
                error={errors.capacity}
                type="number"
                inputMode="numeric"
                min={1}
                max={1000}
                step={1}
                placeholder="80"
              />
            </div>
          </form>
        </CardContent>

        <CardFooter className="border-forest-900/10 bg-paper-dim/50">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              form="add-train-form"
              className="h-11 gap-2 bg-forest-800 px-4 text-[14px] font-semibold text-paper hover:bg-forest-700"
            >
              <Plus aria-hidden="true" />
              Add train
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={clear}
              className="h-11 border-forest-900/20 px-4 text-[14px] font-semibold text-forest-900 hover:bg-forest-900/5"
            >
              Clear form
            </Button>
          </div>
        </CardFooter>
      </Card>

      {submitted ? (
        <Card
          role="status"
          className="mt-6 max-w-3xl bg-paper text-ink ring-forest-700/25"
        >
          <CardHeader>
            <CardTitle className="font-heading text-[17px] font-semibold text-forest-900">
              Ready to save — nothing was saved
            </CardTitle>
            <CardDescription className="text-[13.5px] leading-[1.55] text-ink-muted">
              This preview shows what would be sent once the create-train API is
              connected.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-2">
              <div>
                <dt className="text-[12px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                  Train
                </dt>
                <dd className="mt-1 font-semibold text-forest-900">
                  {submitted.name}{" "}
                  <span className="font-medium text-ink-muted">
                    {submitted.number}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                  Route
                </dt>
                <dd className="mt-1 text-forest-900">
                  {submitted.origin} to {submitted.destination}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                  Departure / arrival
                </dt>
                <dd className="mt-1 text-forest-900">
                  {submitted.departureTime} – {submitted.arrivalTime}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                  Fare
                </dt>
                <dd className="mt-1 text-forest-900">
                  {submitted.fareMinor / 100} BDT (
                  {submitted.fareMinor.toLocaleString("en-US")} poisha)
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                  Seats
                </dt>
                <dd className="mt-1 text-forest-900">
                  {submitted.capacity.toLocaleString("en-US")} seats
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      ) : null}
    </>
  )
}

export { AddTrainForm }
