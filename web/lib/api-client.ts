import { headers as serverHeaders } from "next/headers"

import { mintActorToken } from "@/lib/api-auth"
import { auth } from "@/lib/auth"
import { toRole } from "@/lib/roles"

// Server-only: this module reads the Better Auth session and mints the
// short-lived actor token the API requires. Do not import it in a client
// component.

const apiBaseUrl = (process.env.API_URL ?? "http://localhost:5000").replace(
  /\/+$/,
  ""
)

/** A failed API call, carrying the documented error code and message. */
class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
  }
}

type ApiRequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE"
  body?: unknown
}

type ApiPayload<T> = {
  data?: T
  meta?: unknown
  error?: { code?: string; message?: string }
}

/** Builds the short-lived actor token from the Better Auth session. */
async function actorToken(): Promise<string | null> {
  try {
    const session = await auth.api.getSession({
      headers: await serverHeaders(),
    })

    if (!session) return null

    return mintActorToken({
      userId: session.user.id,
      email: session.user.email,
      role: toRole(session.user.role),
    })
  } catch {
    // Public reads still work without a session; protected routes return 401.
    return null
  }
}

/**
 * Calls the Express API and returns the raw response. The web server is the
 * only caller; identity is carried in a signed header, never in the body.
 */
async function apiFetch(
  path: string,
  options: ApiRequestOptions = {}
): Promise<Response> {
  const requestHeaders: Record<string, string> = { accept: "application/json" }
  const token = await actorToken()

  if (token) requestHeaders["x-rtbs-actor"] = token

  let body: string | undefined

  if (options.body !== undefined) {
    requestHeaders["content-type"] = "application/json"
    body = JSON.stringify(options.body)
  }

  try {
    return await fetch(`${apiBaseUrl}/api/v1${path}`, {
      method: options.method ?? "GET",
      headers: requestHeaders,
      body,
      cache: "no-store",
    })
  } catch {
    throw new ApiError(
      503,
      "API_UNAVAILABLE",
      "The API could not be reached. Make sure the API server is running."
    )
  }
}

/**
 * Calls the Express API. The web app is a client only: it never reads MongoDB
 * or decides authoritative values itself.
 */
async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { data } = await apiRequestEnvelope<T>(path, options)

  return data
}

/**
 * Calls the Express API and keeps the envelope's `meta`, used by paginated
 * lists. Errors and unexpected payloads behave exactly like `apiRequest`.
 */
async function apiRequestEnvelope<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<{ data: T; meta: unknown }> {
  const response = await apiFetch(path, options)

  let payload: ApiPayload<T> | null = null

  try {
    payload = (await response.json()) as ApiPayload<T>
  } catch {
    payload = null
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? "API_ERROR",
      payload?.error?.message ?? "The API request failed."
    )
  }

  if (!payload || !("data" in payload)) {
    throw new ApiError(
      502,
      "INVALID_RESPONSE",
      "The API returned an unexpected response."
    )
  }

  return { data: payload.data as T, meta: payload.meta }
}

export { apiFetch, apiRequest, apiRequestEnvelope, ApiError }
export type { ApiRequestOptions }
