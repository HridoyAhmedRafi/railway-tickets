import { betterAuth } from "better-auth"
import { MongoClient } from "mongodb"
import { mongodbAdapter } from "@better-auth/mongo-adapter"

const client = new MongoClient(process.env.MONGODB_URI as string)
const db = client.db("railway-tickets-db")

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),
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
