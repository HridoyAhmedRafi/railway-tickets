"use server"

import { revalidatePath } from "next/cache"
import { headers } from "next/headers"

import { auth } from "@/lib/auth"
import { ApiError } from "@/lib/api-client"
import { toRole } from "@/lib/roles"
import {
  createTrain as createTrainRequest,
  deleteTrain as deleteTrainRequest,
  updateTrain as updateTrainRequest,
  type TrainInput,
} from "@/lib/trains-api"

type TrainActionResult =
  { ok: true; message: string } | { ok: false; message: string }

/**
 * Reads the signed-in account on the server. The browser cannot choose who
 * created a train: the API derives the actor from the signed session.
 */
async function currentStaffRole(): Promise<"admin" | "train_operator" | null> {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) return null

  const role = toRole(session.user.role)

  if (role !== "admin" && role !== "train_operator") return null

  return role
}

function messageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.code === "API_UNAVAILABLE") {
      return "The API is not reachable. Start the API server and try again."
    }

    return error.message
  }

  return fallback
}

function revalidateTrains(): void {
  revalidatePath("/dashboard/[role]/trains", "page")
  revalidatePath("/dashboard/[role]", "page")
}

async function createTrain(input: TrainInput): Promise<TrainActionResult> {
  const role = await currentStaffRole()

  if (!role) {
    return { ok: false, message: "Sign in as an admin or train operator." }
  }

  try {
    const train = await createTrainRequest(input)
    revalidateTrains()
    return { ok: true, message: `${train.name} was added to the fleet.` }
  } catch (error) {
    return {
      ok: false,
      message: messageFor(error, "The train could not be saved."),
    }
  }
}

async function updateTrain(
  trainId: string,
  input: TrainInput
): Promise<TrainActionResult> {
  const role = await currentStaffRole()

  if (!role) {
    return { ok: false, message: "Sign in as an admin or train operator." }
  }

  try {
    const train = await updateTrainRequest(trainId, input)
    revalidateTrains()
    return { ok: true, message: `${train.name} was updated.` }
  } catch (error) {
    return {
      ok: false,
      message: messageFor(error, "The train could not be updated."),
    }
  }
}

async function deleteTrain(trainId: string): Promise<TrainActionResult> {
  const role = await currentStaffRole()

  if (!role) {
    return { ok: false, message: "Sign in as an admin or train operator." }
  }

  try {
    await deleteTrainRequest(trainId)
    revalidateTrains()
    return { ok: true, message: "The train was deleted." }
  } catch (error) {
    return {
      ok: false,
      message: messageFor(error, "The train could not be deleted."),
    }
  }
}

export { createTrain, deleteTrain, updateTrain }
export type { TrainActionResult }
