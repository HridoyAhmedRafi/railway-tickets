"use server"

import { headers } from "next/headers"

import { auth } from "@/lib/auth"
import { toRole } from "@/lib/roles"

const apiBaseUrl = (process.env.API_URL ?? "http://localhost:5000").replace(
  /\/+$/,
  ""
)

type PaymentInitResult =
  { ok: true; url: string } | { ok: false; message: string }

type PaymentInitResponse = {
  success?: unknown
  bookingId?: unknown
  url?: unknown
  apiResponse?: { failedreason?: unknown }
}

/**
 * Starts the SSLCOMMERZ checkout through the API's interim `/payments/init`
 * endpoint. The browser never calls the gateway directly.
 */
async function startPayment(bookingId: string): Promise<PaymentInitResult> {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session || toRole(session.user.role) !== "passenger") {
    return {
      ok: false,
      message:
        "Sign in with a passenger account to pay. Staff accounts use the console.",
    }
  }

  const id = typeof bookingId === "string" ? bookingId.trim() : ""

  if (!id) {
    return {
      ok: false,
      message:
        "The booking could not be identified. Reload the page and try again.",
    }
  }

  let response: Response

  try {
    response = await fetch(`${apiBaseUrl}/api/v1/payments/init`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bookingId: id }),
      cache: "no-store",
    })
  } catch {
    return {
      ok: false,
      message: "The payment service is not reachable. Try again in a moment.",
    }
  }

  let payload: PaymentInitResponse | null = null

  try {
    payload = (await response.json()) as PaymentInitResponse
  } catch {
    payload = null
  }

  if (
    !response.ok ||
    payload?.success !== true ||
    typeof payload.url !== "string" ||
    !payload.url
  ) {
    const reason =
      typeof payload?.apiResponse?.failedreason === "string"
        ? payload.apiResponse.failedreason
        : ""

    return {
      ok: false,
      message: reason || "The payment gateway could not be started. Try again.",
    }
  }

  return { ok: true, url: payload.url }
}

export { startPayment }
export type { PaymentInitResult }
