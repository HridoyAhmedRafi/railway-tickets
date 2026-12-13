import { cache } from "react"
import { headers } from "next/headers"

import { auth } from "@/lib/auth"

/**
 * Resolves the Better Auth session once per request. The dashboard layout, the
 * page, and every server-side API call each need the session, so without
 * memoization a single render resolves it several times. `React.cache` shares
 * one result between them for the life of the request.
 *
 * Server-only: `next/headers` cannot be imported from a client component.
 */
const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers() })
)

export { getSession }
