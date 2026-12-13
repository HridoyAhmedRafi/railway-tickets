import type { NextFunction, Request, Response } from "express";
import { promisify } from "node:util";
import zlib from "node:zlib";

/**
 * Response compression without a dependency (`compression` is not installed
 * and the prototype keeps its dependency set fixed).
 *
 * Every route in this API answers with one buffered payload (`res.send`, no
 * streaming, no SSE), so the middleware collects the body, compresses it once
 * on `res.end`, and rewrites `Content-Length`. Brotli is preferred when the
 * client offers it; gzip and deflate are the fallbacks.
 *
 * Compresses when all of these hold:
 * - the client accepts an encoding with `q > 0`,
 * - the response is not a body-less status and has a text/JSON content type,
 * - the body is at least `MIN_BYTES` (tiny errors cost more CPU than they save),
 * - no `Content-Encoding` was set and `Cache-Control` has no `no-transform`.
 */
type Encoding = "br" | "gzip" | "deflate";

type WriteCallback = (error?: Error | null) => void;

const MIN_BYTES = 1024;
const GZIP_OPTIONS = { level: 6 } as const;
const BROTLI_OPTIONS = {
  params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 },
};

const gzip = promisify(zlib.gzip);
const deflate = promisify(zlib.deflate);
const brotli = promisify(zlib.brotliCompress);

const COMPRESSIBLE_TYPE =
  /^(?:text\/|application\/(?:json|javascript|xml|x-ndjson)|image\/svg\+xml)/i;

/** `Accept-Encoding` weights; `*` fills in anything not named explicitly. */
const parseAcceptEncoding = (
  header: string | undefined,
): Map<Encoding, number> => {
  const explicit = new Map<Encoding, number>();
  let wildcard: number | null = null;

  if (!header) return explicit;

  for (const part of header.split(",")) {
    const [rawName, ...params] = part.trim().toLowerCase().split(";");
    const name = rawName.trim();

    let quality = 1;

    for (const param of params) {
      const [key, value] = param.trim().split("=");

      if (key === "q") {
        const parsed = Number(value);

        if (Number.isFinite(parsed)) quality = Math.min(Math.max(parsed, 0), 1);
      }
    }

    if (name === "*") {
      wildcard = quality;
      continue;
    }

    if (name === "br" || name === "gzip" || name === "deflate") {
      explicit.set(name, quality);
    }
  }

  if (wildcard !== null) {
    for (const encoding of ["br", "gzip", "deflate"] as const) {
      if (!explicit.has(encoding)) explicit.set(encoding, wildcard);
    }
  }

  return explicit;
};

/** Highest-weight encoding wins; ties prefer brotli, then gzip, then deflate. */
const selectEncoding = (header: string | undefined): Encoding | null => {
  const weights = parseAcceptEncoding(header);
  const preference: Encoding[] = ["br", "gzip", "deflate"];

  let best: Encoding | null = null;
  let bestWeight = 0;

  for (const encoding of preference) {
    const weight = weights.get(encoding) ?? 0;

    if (weight > bestWeight) {
      best = encoding;
      bestWeight = weight;
    }
  }

  return best;
};

const appendVary = (res: Response, value: string): void => {
  const current = res.getHeader("Vary");
  const text = Array.isArray(current)
    ? current.join(", ")
    : current
      ? String(current)
      : "";

  if (
    text
      .toLowerCase()
      .split(/\s*,\s*/)
      .includes(value.toLowerCase())
  )
    return;

  res.setHeader("Vary", text ? `${text}, ${value}` : value);
};

const compress = async (body: Buffer, encoding: Encoding): Promise<Buffer> => {
  switch (encoding) {
    case "br":
      return brotli(body, BROTLI_OPTIONS);
    case "gzip":
      return gzip(body, GZIP_OPTIONS);
    default:
      return deflate(body, GZIP_OPTIONS);
  }
};

const isCompressible = (res: Response): boolean => {
  const status = res.statusCode;

  if (status < 200 || status === 204 || status === 304) return false;
  if (res.getHeader("Content-Encoding")) return false;

  const cacheControl = String(
    res.getHeader("Cache-Control") ?? "",
  ).toLowerCase();

  if (cacheControl.includes("no-transform")) return false;

  const contentType = String(res.getHeader("Content-Type") ?? "");

  return COMPRESSIBLE_TYPE.test(contentType);
};

/**
 * Buffers the response body and compresses it on `end`. Nothing in this API
 * streams, so buffering costs one copy of a JSON payload and keeps the
 * middleware independent of Express internals.
 */
export const compressResponses = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const skip = () => next();

  appendVary(res, "Accept-Encoding");

  if (req.method === "HEAD") return skip();

  const encoding = selectEncoding(req.headers["accept-encoding"]);

  if (!encoding) return skip();

  const chunks: Buffer[] = [];
  const pendingCallbacks: WriteCallback[] = [];
  let totalBytes = 0;
  let finished = false;

  const originalEnd = res.end.bind(res);

  const flush = (
    body: Buffer,
    callback?: WriteCallback,
    rewriteLength = false,
  ): void => {
    // Only the compressed representation needs a new length. Leaving the
    // original header alone keeps body-less 304s free of a bogus
    // `Content-Length: 0`.
    if (rewriteLength) res.setHeader("Content-Length", body.length);
    originalEnd(body, () => {
      callback?.();

      for (const pending of pendingCallbacks) pending();
    });
  };

  const finalize = async (endCallback?: WriteCallback): Promise<void> => {
    if (finished) return;
    finished = true;

    const body = Buffer.concat(chunks, totalBytes);

    if (body.length < MIN_BYTES || !isCompressible(res)) {
      flush(body, endCallback);
      return;
    }

    try {
      const compressed = await compress(body, encoding);

      res.setHeader("Content-Encoding", encoding);
      flush(compressed, endCallback, true);
    } catch (error) {
      // A compressor failure must never fail the request: fall back to the
      // identity representation that was already buffered.
      console.error("compression failed", error);
      res.removeHeader("Content-Encoding");
      flush(body, endCallback);
    }
  };

  res.write = ((
    chunk: string | Buffer | Uint8Array,
    chunkEncoding?: BufferEncoding | WriteCallback,
    callback?: WriteCallback,
  ): boolean => {
    const encode =
      typeof chunkEncoding === "string" ? chunkEncoding : undefined;
    const done = typeof chunkEncoding === "function" ? chunkEncoding : callback;
    const buffer =
      typeof chunk === "string"
        ? Buffer.from(chunk, encode)
        : Buffer.from(chunk);

    chunks.push(buffer);
    totalBytes += buffer.length;

    if (done) pendingCallbacks.push(done);

    return true;
  }) as typeof res.write;

  res.end = ((
    chunk?: string | Buffer | Uint8Array | WriteCallback,
    chunkEncoding?: BufferEncoding | WriteCallback,
    callback?: WriteCallback,
  ) => {
    const encode =
      typeof chunkEncoding === "string" ? chunkEncoding : undefined;
    const done =
      typeof chunk === "function"
        ? chunk
        : typeof chunkEncoding === "function"
          ? chunkEncoding
          : callback;

    if (chunk && typeof chunk !== "function") {
      const buffer =
        typeof chunk === "string"
          ? Buffer.from(chunk, encode)
          : Buffer.from(chunk);

      chunks.push(buffer);
      totalBytes += buffer.length;
    }

    void finalize(done);

    return res;
  }) as typeof res.end;

  next();
};
