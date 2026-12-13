/**
 * Tiny in-process TTL cache for read-heavy public endpoints.
 *
 * The API runs as a single long-lived Express process (see `server.ts`), so a
 * process-local `Map` is enough and needs no new dependency, no Redis, and no
 * serialization. Entries expire lazily on read, and writes invalidate by key
 * prefix so a changed record is never served stale after a mutation.
 *
 * Cached values are treated as immutable: never mutate an object returned by
 * `get`. Store freshly built response objects only.
 */
type CacheEntry = {
  value: unknown;
  expiresAt: number;
};

/** Roughly a few hundred distinct train query combinations. */
const MAX_ENTRIES = 500;

const store = new Map<string, CacheEntry>();

const get = <T>(key: string): T | undefined => {
  const entry = store.get(key);

  if (!entry) return undefined;

  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return undefined;
  }

  return entry.value as T;
};

const set = (key: string, value: unknown, ttlMs: number): void => {
  if (ttlMs <= 0) return;

  if (!store.has(key) && store.size >= MAX_ENTRIES) {
    // Map keeps insertion order, so the first key is the oldest entry.
    const oldest = store.keys().next();

    if (!oldest.done) store.delete(oldest.value);
  }

  store.set(key, { value, expiresAt: Date.now() + ttlMs });
};

/** Drops every entry, or only the entries whose key starts with `prefix`. */
const clear = (prefix?: string): void => {
  if (prefix === undefined) {
    store.clear();
    return;
  }

  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
};

export default { get, set, clear };
