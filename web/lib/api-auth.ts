import { createHmac } from "node:crypto"

import type { Role } from "@/lib/roles"

const AUDIENCE = "rtbs-api"
const TOKEN_TTL_SECONDS = 120

type ApiActor = {
  userId: string
  email: string
  role: Role
}

function readSecret(): string {
  const secret = process.env.API_INTERNAL_SECRET?.trim()

  if (!secret || secret.length < 32) {
    throw new Error("API_INTERNAL_SECRET must be at least 32 characters.")
  }

  return secret
}

/**
 * Mints the short-lived actor token the web server sends to the Express API.
 * The token is signed with a server-only secret and never reaches the browser.
 */
function mintActorToken(actor: ApiActor): string {
  const now = Math.floor(Date.now() / 1000)
  const payload = JSON.stringify({
    userId: actor.userId,
    email: actor.email,
    role: actor.role,
    aud: AUDIENCE,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  })
  const body = Buffer.from(payload, "utf8").toString("base64url")
  const signature = createHmac("sha256", readSecret())
    .update(body)
    .digest("base64url")

  return `${body}.${signature}`
}

export { mintActorToken }
export type { ApiActor }
