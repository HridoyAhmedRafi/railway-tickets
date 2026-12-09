"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { signOut } from "@/lib/auth-client"

/**
 * Signs the passenger out through Better Auth and refreshes the server
 * components so the header drops back to the guest actions.
 */
function useSignOut() {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [failed, setFailed] = React.useState(false)

  const signOutUser = React.useCallback(async () => {
    setPending(true)
    setFailed(false)

    try {
      const result = await signOut()
      if (result.error) {
        setFailed(true)
        return false
      }
      // A signed-out visitor always lands on the create-account screen.
      router.replace("/register")
      return true
    } catch {
      setFailed(true)
      return false
    } finally {
      setPending(false)
    }
  }, [router])

  return { signOutUser, pending, failed }
}

export { useSignOut }
