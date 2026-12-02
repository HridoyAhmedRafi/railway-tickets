import { MongoClient, type Db } from "mongodb"

/**
 * The auth module opens its own client against this database, so keep the
 * name in sync with `lib/auth.ts`.
 */
const databaseName = "railway-tickets-db"

type MongoCache = {
  client: MongoClient | null
  connecting: Promise<MongoClient> | null
}

const globalForMongo = globalThis as typeof globalThis & {
  __rtbsMongo?: MongoCache
}

function getClient(): Promise<MongoClient> {
  const cache = (globalForMongo.__rtbsMongo ??= {
    client: null,
    connecting: null,
  })

  if (cache.client) return Promise.resolve(cache.client)

  if (!cache.connecting) {
    const uri = process.env.MONGODB_URI
    if (!uri) return Promise.reject(new Error("MONGODB_URI is not set."))

    cache.connecting = new MongoClient(uri)
      .connect()
      .then((client) => {
        cache.client = client
        return client
      })
  }

  return cache.connecting
}

/** Shared MongoDB handle for server components and server actions. */
async function getDb(): Promise<Db> {
  const client = await getClient()
  return client.db(databaseName)
}

export { getDb }
