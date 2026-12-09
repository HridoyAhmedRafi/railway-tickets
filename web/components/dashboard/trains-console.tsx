"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Eye,
  Loader2,
  Pencil,
  Plus,
  Ticket,
  TrainFront,
  Trash2,
} from "lucide-react"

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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { deleteTrain } from "@/app/dashboard/[role]/trains/actions"
import { dashboardPath, type Role } from "@/lib/roles"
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

function formatDate(value: string | null): string {
  if (!value) return "Not recorded"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return "Not recorded"

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(date)
}

function DetailRow({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-[12px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-[14px] font-medium [overflow-wrap:anywhere] text-forest-900">
        {value}
      </dd>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-paper-dim/70 px-3 py-2.5 ring-1 ring-forest-900/8">
      <p className="text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
        {label}
      </p>
      <p className="mt-1 font-heading text-[20px] leading-none font-semibold text-forest-900 tabular-nums">
        {value}
      </p>
    </div>
  )
}

function TrainsConsole({ role, trains, loadError }: TrainsConsoleProps) {
  const router = useRouter()
  const [formOpen, setFormOpen] = React.useState(false)
  const [editingTrain, setEditingTrain] = React.useState<Train | null>(null)
  const [viewTrain, setViewTrain] = React.useState<Train | null>(null)
  const [notice, setNotice] = React.useState<Notice | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<Train | null>(null)
  const [deleting, setDeleting] = React.useState(false)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)

  function openAdd() {
    setEditingTrain(null)
    setFormOpen(true)
    setNotice(null)
  }

  function openEdit(train: Train) {
    setEditingTrain(train)
    setFormOpen(true)
    setNotice(null)
  }

  function closeForm() {
    setFormOpen(false)
    setEditingTrain(null)
  }

  function handleSaved(message: string) {
    closeForm()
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

    setDeleteTarget(null)
    setNotice({ tone: "success", text: result.message })
    router.refresh()
  }

  const ownerLabel =
    role === "admin" ? "All trains on the platform" : "Trains you created"
  const seats = trains.reduce((total, train) => total + train.capacity, 0)
  const booked = trains.reduce(
    (total, train) => total + train.confirmedCount,
    0
  )
  const summary =
    trains.length === 0
      ? "No trains yet"
      : `${trains.length} ${trains.length === 1 ? "train" : "trains"} · ${booked} of ${seats} seats booked`

  return (
    <>
      <section aria-labelledby="train-list-heading" className="mt-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2
              id="train-list-heading"
              className="font-heading text-[18px] font-semibold text-forest-900"
            >
              {ownerLabel}
            </h2>
            <p className="mt-1 text-[13px] text-ink-muted">
              {loadError ? "Could not load trains" : summary}
            </p>
          </div>
          <Button
            type="button"
            onClick={openAdd}
            className="h-10 gap-2 bg-forest-800 px-4 text-[14px] font-semibold text-paper hover:bg-forest-700"
          >
            <Plus aria-hidden="true" />
            Add train
          </Button>
        </div>

        {notice ? (
          <Alert
            role={notice.tone === "success" ? "status" : "alert"}
            variant={notice.tone === "success" ? "default" : "destructive"}
            className={
              notice.tone === "success"
                ? "mt-5 border-forest-700/25 bg-forest-700/8 text-forest-900"
                : "mt-5"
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

        {loadError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-700/20 bg-red-50 px-5 py-4 dark:border-red-400/30 dark:bg-red-950/40"
          >
            <p className="text-[14px] text-red-800 dark:text-red-200">
              {loadError}
            </p>
          </div>
        ) : trains.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-forest-900/20 bg-paper/60 px-5 py-10 text-center">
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
              Add the first train to start managing routes, fares, and seating.
            </p>
            <Button
              type="button"
              onClick={openAdd}
              variant="outline"
              className="mt-4 h-10 gap-2 border-forest-900/20 px-4 text-[13.5px] font-semibold text-forest-900 hover:bg-forest-900/5"
            >
              <Plus aria-hidden="true" />
              Add your first train
            </Button>
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-forest-900/10 overflow-hidden rounded-xl border border-forest-900/12 bg-paper">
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

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  {role === "admin" ? (
                    <Button
                      variant="outline"
                      nativeButton={false}
                      render={
                        <Link
                          href={`${dashboardPath(role)}/trains/${train.id}/tickets`}
                        />
                      }
                      className="h-9 gap-2 border-forest-900/20 px-3 text-[13px] font-semibold text-forest-900 hover:bg-forest-900/5"
                    >
                      <Ticket aria-hidden="true" />
                      Tickets
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setViewTrain(train)}
                    className="h-9 gap-2 border-forest-900/20 px-3 text-[13px] font-semibold text-forest-900 hover:bg-forest-900/5"
                  >
                    <Eye aria-hidden="true" />
                    View
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openEdit(train)}
                    className="h-9 gap-2 border-forest-900/20 px-3 text-[13px] font-semibold text-forest-900 hover:bg-forest-900/5"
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
                    className="h-9 gap-2 border-red-700/25 px-3 text-[13px] font-semibold text-red-800 hover:bg-red-50 dark:border-red-400/30 dark:text-red-200 dark:hover:bg-red-950/40"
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

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) closeForm()
        }}
      >
        <DialogContent className="max-w-2xl">
          <TrainForm
            key={editingTrain?.id ?? "new"}
            train={editingTrain}
            onSaved={handleSaved}
            onCancel={closeForm}
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(viewTrain)}
        onOpenChange={(open) => {
          if (!open) setViewTrain(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Train details</DialogTitle>
            <DialogDescription>
              {viewTrain ? `${viewTrain.name} · ${viewTrain.number}` : null}
            </DialogDescription>
          </DialogHeader>

          {viewTrain ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Seats" value={viewTrain.capacity} />
                <Stat label="Booked" value={viewTrain.confirmedCount} />
                <Stat
                  label="Available"
                  value={Math.max(
                    viewTrain.capacity - viewTrain.confirmedCount,
                    0
                  )}
                />
              </div>

              <dl className="min-w-0 divide-y divide-forest-900/10 rounded-xl border border-forest-900/12 px-4">
                <DetailRow
                  label="Train number"
                  value={
                    <span className="font-mono text-[13px]">
                      {viewTrain.number}
                    </span>
                  }
                />
                <DetailRow
                  label="Route"
                  value={`${viewTrain.origin} to ${viewTrain.destination}`}
                />
                <DetailRow label="Departure" value={viewTrain.departureTime} />
                <DetailRow label="Arrival" value={viewTrain.arrivalTime} />
                <DetailRow
                  label="Fare"
                  value={`${bdt(viewTrain.fareMinor)} per seat`}
                />
                <DetailRow label="Timezone" value={viewTrain.timezone} />
                <DetailRow
                  label="Created by"
                  value={viewTrain.createdByEmail ?? "Not recorded"}
                />
                <DetailRow
                  label="Added"
                  value={formatDate(viewTrain.createdAt)}
                />
                <DetailRow
                  label="Last updated"
                  value={formatDate(viewTrain.updatedAt)}
                />
              </dl>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null)
            setDeleteError(null)
          }
        }}
      >
        <AlertDialogContent className="bg-paper text-ink ring-forest-900/15">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-heading text-[17px] font-semibold text-forest-900">
              Delete {deleteTarget?.name ?? "this train"}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13.5px] leading-[1.55] text-ink-muted">
              This permanently removes the train record and cannot be undone.
              {deleteTarget && deleteTarget.confirmedCount > 0
                ? ` This train already has ${deleteTarget.confirmedCount} confirmed seats, so the API will refuse the delete.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {deleteError ? (
            <p className="text-[13px] font-medium text-red-800 dark:text-red-200">
              {deleteError}
            </p>
          ) : null}

          <AlertDialogFooter className="border-forest-900/10 bg-paper-dim/60">
            <AlertDialogCancel
              disabled={deleting}
              className="h-10 border-forest-900/20 text-[13.5px] font-semibold text-forest-900 hover:bg-forest-900/5"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleDelete()
              }}
              disabled={deleting}
              className="h-10 gap-2 bg-red-700 text-white hover:bg-red-800"
            >
              {deleting ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              {deleting ? "Deleting…" : "Delete permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export { TrainsConsole }
