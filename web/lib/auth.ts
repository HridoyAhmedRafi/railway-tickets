import { betterAuth } from "better-auth"
import { MongoClient } from "mongodb"
import { mongodbAdapter } from "@better-auth/mongo-adapter"

const client = new MongoClient(process.env.MONGODB_URI as string)
const db = client.db("railway-tickets-db")

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),
  session: {
    // Resolving the session is the hottest path in this app: the dashboard
    // layout, the page, and every server-side API call each call getSession().
    // Without a cache each one is a MongoDB round trip. The signed cookie
    // cache serves those reads from the cookie instead.
    //
    // maxAge is deliberately short: revoking a session (done when an admin
    // changes a role) cannot invalidate a cookie that was already issued, so
    // this value is the longest a revoked session or a stale role can still
    // resolve. 60s keeps that window tight while still removing almost every
    // session read from the database.
    cookieCache: {
      enabled: true,
      maxAge: 60,
      strategy: "compact",
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "passenger",
        input: false, // Prevents users from setting this via sign-up/update APIs
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    // Sign-up creates a session by default, so duplicate emails return a real
    // error instead of the generic anti-enumeration response.
  },
})
