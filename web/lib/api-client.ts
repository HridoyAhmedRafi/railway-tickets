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
  error?: { code?: string; message?: string }
}

/**
 * Calls the Express API. The web app is a client only: it never reads MongoDB
 * or decides authoritative values itself.
 */
async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" }
  let body: string | undefined

  if (options.body !== undefined) {
    headers["content-type"] = "application/json"
    body = JSON.stringify(options.body)
  }

  let response: Response

  try {
    response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
      method: options.method ?? "GET",
      headers,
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

  return payload.data as T
}

export { apiRequest, ApiError }
export type { ApiRequestOptions }
