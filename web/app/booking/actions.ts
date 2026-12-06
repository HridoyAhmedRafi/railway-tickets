"use server"

import { headers } from "next/headers"

import { auth } from "@/lib/auth"
import { ApiError } from "@/lib/api-client"
import {
  createBooking as createBookingRequest,
  getActiveBooking,
  type Booking,
  type BookingActor,
  type BookingInput,
} from "@/lib/bookings-api"
import { toRole } from "@/lib/roles"

type BookingActionResult =
  | { ok: true; booking: Booking }
  | { ok: false; message: string; activeBookingId?: string }

/**
 * Reads the signed-in account on the server. The browser cannot choose who
 * owns a booking: the actor comes from the Better Auth session.
 */
async function currentPassenger(): Promise<BookingActor | null> {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) return null

  if (toRole(session.user.role) !== "passenger") return null

  return {
    userId: session.user.id,
    email: session.user.email,
    role: "passenger",
  }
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

async function createBooking(
  input: BookingInput
): Promise<BookingActionResult> {
  const actor = await currentPassenger()

  if (!actor) {
    return {
      ok: false,
      message:
        "Sign in with a passenger account to book. Staff accounts use the console.",
    }
  }

  try {
    const booking = await createBookingRequest(input, actor)
    return { ok: true, booking }
  } catch (error) {
    // The passenger already holds an unpaid booking. Send them to that
    // booking's payment page instead of showing a dead end.
    if (error instanceof ApiError && error.code === "ACTIVE_HOLD_EXISTS") {
      try {
        const active = await getActiveBooking(actor.userId)

        if (active) {
          return {
            ok: false,
            message:
              "You already have an unpaid booking. Continue to payment for that booking.",
            activeBookingId: active.id,
          }
        }
      } catch {
        // Fall through to the generic message below.
      }
    }

    return {
      ok: false,
      message: messageFor(error, "The booking could not be saved."),
    }
  }
}

export { createBooking }
export type { BookingActionResult }
