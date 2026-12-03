"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Pencil, TrainFront, Trash2 } from "lucide-react"

import { TrainForm } from "@/components/dashboard/add-train-form"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { deleteTrain } from "@/app/dashboard/[role]/trains/actions"
import type { Role } from "@/lib/roles"
import type { Train } from "@/lib/trains-api"

type TrainsConsoleProps = {
  role: Extract<Role, "admin" | "train_operator">
  trains: Train[]
  loadError: string | null
}

type Notice = { tone: "success" | "error"; text: string }

function bdt(amountMinor: number): string {
  return `${(amountMinor / 100).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })} BDT`
}

function TrainsConsole({ role, trains, loadError }: TrainsConsoleProps) {
  const router = useRouter()
  const [editingTrain, setEditingTrain] = React.useState<Train | null>(null)
  const [notice, setNotice] = React.useState<Notice | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<Train | null>(null)
  const [deleting, setDeleting] = React.useState(false)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)

  function handleEdit(train: Train) {
    setEditingTrain(train)
    setNotice(null)
    window.requestAnimationFrame(() => {
      document.getElementById("add-train-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    })
  }

  function handleSaved(message: string) {
    setEditingTrain(null)
    setNotice({ tone: "success", text: message })
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) return

    setDeleting(true)
    setDeleteError(null)

    const result = await deleteTrain(deleteTarget.id)

    setDeleting(false)

    if (!result.ok) {
      setDeleteError(result.message)
      return
    }

    if (editingTrain?.id === deleteTarget.id) setEditingTrain(null)
    setDeleteTarget(null)
    setNotice({ tone: "success", text: result.message })
    router.refresh()
  }

  const ownerLabel =
    role === "admin" ? "All trains on the platform" : "Trains you created"

  return (
    <>
      {notice ? (
        <Alert
          role={notice.tone === "success" ? "status" : "alert"}
          variant={notice.tone === "success" ? "default" : "destructive"}
          className={
            notice.tone === "success"
              ? "mt-6 max-w-3xl border-forest-700/25 bg-forest-700/8 text-forest-900"
              : "mt-6 max-w-3xl"
          }
        >
          <AlertTitle>
            {notice.tone === "success" ? "Saved" : "Something went wrong"}
          </AlertTitle>
          <AlertDescription className="text-ink-muted">
            {notice.text}
          </AlertDescription>
        </Alert>
      ) : null}

      <TrainForm
        key={editingTrain?.id ?? "new"}
        train={editingTrain}
        onSaved={handleSaved}
        onCancelEdit={() => setEditingTrain(null)}
      />

      <section aria-labelledby="train-list-heading" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="train-list-heading"
              className="font-heading text-[18px] font-semibold text-forest-900"
            >
              {ownerLabel}
            </h2>
            <p className="mt-1 text-[13px] text-ink-muted">
              {trains.length} {trains.length === 1 ? "train" : "trains"}
            </p>
          </div>
        </div>

        {loadError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4"
          >
            <p className="text-[14px] text-red-800">{loadError}</p>
          </div>
        ) : trains.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-forest-900/20 bg-paper/60 px-5 py-10 text-center">
            <TrainFront
              className="mx-auto size-6 text-forest-700"
              aria-hidden="true"
            />
            <p className="mt-3 text-[14.5px] font-semibold text-forest-900">
              {role === "admin"
                ? "No trains have been added yet."
                : "You have not added a train yet."}
            </p>
            <p className="mx-auto mt-1 max-w-md text-[13.5px] leading-[1.55] text-ink-muted">
              Use the form above to add the first train.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-forest-900/10 overflow-hidden rounded-xl border border-forest-900/12 bg-paper">
            {trains.map((train) => (
              <li
                key={train.id || train.trainNumber}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-forest-900">
                    {train.name}{" "}
                    <span className="ml-1 rounded-md bg-forest-900/8 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-forest-800">
                      {train.number}
                    </span>
                  </p>
                  <p className="mt-1 text-[13.5px] text-ink-muted">
                    {train.origin} to {train.destination} ·{" "}
                    {train.departureTime}–{train.arrivalTime}
                  </p>
                  <p className="mt-1 text-[13px] text-ink-muted">
                    {bdt(train.fareMinor)} per seat · {train.confirmedCount} of{" "}
                    {train.capacity} seats booked
                  </p>
                  {role === "admin" ? (
                    <p className="mt-1 text-[12.5px] text-ink-muted">
                      Created by{" "}
                      <span className="font-medium text-forest-900">
                        {train.createdByEmail ?? "an unrecorded account"}
                      </span>
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleEdit(train)}
                    className="h-10 gap-2 border-forest-900/20 px-3 text-[13.5px] font-semibold text-forest-900 hover:bg-forest-900/5"
                  >
                    <Pencil aria-hidden="true" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDeleteError(null)
                      setDeleteTarget(train)
                    }}
                    className="h-10 gap-2 border-red-700/25 px-3 text-[13.5px] font-semibold text-red-800 hover:bg-red-50"
                  >
                    <Trash2 aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null)
            setDeleteError(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {deleteTarget?.name ?? "this train"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This removes the train record. It cannot be undone.
              {deleteTarget && deleteTarget.confirmedCount > 0
                ? ` It has ${deleteTarget.confirmedCount} confirmed seats, so the API will refuse the delete.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {deleteError ? (
            <p className="text-[13px] font-medium text-red-800">{deleteError}</p>
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep train</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleDelete()
              }}
              disabled={deleting}
              className="gap-2 bg-red-700 text-white hover:bg-red-800"
            >
              {deleting ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              {deleting ? "Deleting…" : "Delete train"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export { TrainsConsole }
