"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Plus, Save } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  onCancel: () => void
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
 * Shared add/edit train form, rendered inside a dialog. Adding calls
 * `POST /api/v1/trains`; editing calls `PATCH /api/v1/trains/{id}`. The creator
 * comes from the signed-in session.
 */
function TrainForm({ train, onSaved, onCancel }: TrainFormProps) {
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

    setErrors({})
    router.refresh()
    onSaved(result.message)
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {editing ? `Edit ${train?.name}` : "Add a train"}
        </DialogTitle>
        <DialogDescription>
          {editing
            ? "Update the train profile. The creator stays recorded on the train."
            : "Enter the details for a new train. Fares are stored as integer poisha and your account is recorded as the creator."}
        </DialogDescription>
      </DialogHeader>

      <form
        id="add-train-form"
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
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

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={pending}
            className="h-11 w-full border-forest-900/20 px-4 text-[14px] font-semibold text-forest-900 hover:bg-forest-900/5 sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={pending}
            className="h-11 w-full gap-2 bg-forest-800 px-4 text-[14px] font-semibold text-paper hover:bg-forest-700 sm:w-auto"
          >
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : editing ? (
              <Save aria-hidden="true" />
            ) : (
              <Plus aria-hidden="true" />
            )}
            {pending ? "Saving…" : editing ? "Save changes" : "Add train"}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

export { TrainForm }
