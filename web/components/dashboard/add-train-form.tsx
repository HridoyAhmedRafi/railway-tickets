"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Info, Loader2, Plus, Save, X } from "lucide-react"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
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
import { createTrain, updateTrain } from "@/app/dashboard/[role]/trains/actions"
import type { Train } from "@/lib/trains-api"

type FieldName =
  | "name"
  | "trainNumber"
  | "origin"
  | "destination"
  | "departureTime"
  | "arrivalTime"
  | "fare"
  | "capacity"

type Values = Record<FieldName, string>
type Errors = Partial<Record<FieldName, string>>

type TrainFormProps = {
  train: Train | null
  onSaved: (message: string) => void
  onCancelEdit: () => void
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
  trainNumber: "",
  origin: "",
  destination: "",
  departureTime: "",
  arrivalTime: "",
  fare: "",
  capacity: "",
}

const fieldOrder: FieldName[] = [
  "name",
  "trainNumber",
  "origin",
  "destination",
  "departureTime",
  "arrivalTime",
  "fare",
  "capacity",
]

const fieldLabels: Record<FieldName, string> = {
  name: "Train name",
  trainNumber: "Train number",
  origin: "Origin station",
  destination: "Destination station",
  departureTime: "Departure time",
  arrivalTime: "Arrival time",
  fare: "Fare per seat (BDT)",
  capacity: "Total seats",
}

function valuesFromTrain(train: Train | null): Values {
  if (!train) return emptyValues

  return {
    name: train.name,
    trainNumber: train.trainNumber || train.number,
    origin: train.origin,
    destination: train.destination,
    departureTime: train.departureTime,
    arrivalTime: train.arrivalTime,
    fare: String(train.fareMinor / 100),
    capacity: String(train.capacity),
  }
}

function validate(values: Values): Errors {
  const errors: Errors = {}
  const text = (value: string) => value.trim()

  if (!text(values.name)) errors.name = "Enter the train name."
  if (!text(values.trainNumber)) errors.trainNumber = "Enter the train number."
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
      <Label
        htmlFor={id}
        className="text-[13px] font-semibold text-forest-900"
      >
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

/**
 * Shared add/edit train form. Adding calls `POST /api/v1/trains`; editing calls
 * `PATCH /api/v1/trains/{id}`. The creator comes from the signed-in session.
 */
function TrainForm({ train, onSaved, onCancelEdit }: TrainFormProps) {
  const router = useRouter()
  const [values, setValues] = React.useState<Values>(() =>
    valuesFromTrain(train)
  )
  const [errors, setErrors] = React.useState<Errors>({})
  const [formError, setFormError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(false)

  const editing = Boolean(train)

  function update(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setFormError(null)
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (pending) return

    const nextErrors = validate(values)
    setErrors(nextErrors)

    const firstInvalid = fieldOrder.find((field) => nextErrors[field])

    if (firstInvalid) {
      document.getElementById(`train-${firstInvalid}`)?.focus()
      return
    }

    const input = {
      name: values.name.trim(),
      trainNumber: values.trainNumber.trim().toUpperCase(),
      origin: values.origin.trim(),
      destination: values.destination.trim(),
      departureTime: values.departureTime,
      arrivalTime: values.arrivalTime,
      fareMinor: Math.round(Number(values.fare) * 100),
      capacity: Number(values.capacity),
      timezone: "Asia/Dhaka",
    }

    setPending(true)
    setFormError(null)

    const result = train
      ? await updateTrain(train.id, input)
      : await createTrain(input)

    setPending(false)

    if (!result.ok) {
      setFormError(result.message)
      return
    }

    if (!train) setValues(emptyValues)
    setErrors({})
    router.refresh()
    onSaved(result.message)
  }

  function clear() {
    setValues(emptyValues)
    setErrors({})
    setFormError(null)

    if (train) onCancelEdit()
  }

  return (
    <Card className="mt-8 max-w-3xl bg-paper text-ink ring-forest-900/12">
      <CardHeader>
        <CardTitle className="font-heading text-[18px] font-semibold text-forest-900">
          {editing ? `Edit ${train?.name}` : "Add a train"}
        </CardTitle>
        <CardDescription className="text-[13.5px] leading-[1.55] text-ink-muted">
          {editing
            ? "Update the train profile. Capacity is recalculated into the default coach layout."
            : "Enter the details for a train. Fares are stored as integer poisha and the creator is recorded from your account."}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <Alert
          className="mb-6 border-forest-700/20 bg-forest-700/8 text-forest-900"
          role="note"
        >
          <Info aria-hidden="true" />
          <AlertTitle>
            {editing ? "Editing an existing train" : "Saved to the database"}
          </AlertTitle>
          <AlertDescription className="text-ink-muted">
            {editing
              ? "Saving updates the train record. The original creator stays unchanged."
              : "Submitting writes the train through the API and records your user id and email as the creator."}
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
              id="train-trainNumber"
              label={fieldLabels.trainNumber}
              value={values.trainNumber}
              onChange={(value) => update("trainNumber", value)}
              error={errors.trainNumber}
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

          {formError ? (
            <Alert variant="destructive" role="alert">
              <AlertTitle>Could not save the train</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}
        </form>
      </CardContent>

      <CardFooter className="border-forest-900/10 bg-paper-dim/50">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            form="add-train-form"
            disabled={pending}
            className="h-11 gap-2 bg-forest-800 px-4 text-[14px] font-semibold text-paper hover:bg-forest-700"
          >
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : editing ? (
              <Save aria-hidden="true" />
            ) : (
              <Plus aria-hidden="true" />
            )}
            {pending
              ? "Saving…"
              : editing
                ? "Save changes"
                : "Add train"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={clear}
            disabled={pending}
            className="h-11 border-forest-900/20 px-4 text-[14px] font-semibold text-forest-900 hover:bg-forest-900/5"
          >
            {editing ? (
              <>
                <X aria-hidden="true" />
                Cancel edit
              </>
            ) : (
              "Clear form"
            )}
          </Button>
        </div>
      </CardFooter>
    </Card>
  )
}

export { TrainForm }
