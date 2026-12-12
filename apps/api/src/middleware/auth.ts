import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../lib/api-error.ts";
import {
  ACTOR_AUDIENCE,
  isActorRole,
  type Actor,
  type ActorRole,
} from "../lib/actor.ts";

const ACTOR_HEADER = "x-rtbs-actor";
const TOKEN_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

type RequestWithActor = Request & { actor?: Actor };

const readActorToken = (req: Request): string | null => {
  const value = req.get(ACTOR_HEADER);
  const token = typeof value === "string" ? value.trim() : "";
  return token || null;
};

const safeEqual = (left: string, right: string): boolean => {
  const leftBytes = Buffer.from(left, "utf8");
  const rightBytes = Buffer.from(right, "utf8");

  if (leftBytes.length !== rightBytes.length) return false;

  return timingSafeEqual(leftBytes, rightBytes);
};

/**
 * Verifies the short-lived token minted by the web server after Better Auth
 * validates the session. The browser never sees this token, and the API never
 * trusts a role or user id from a request body or query string.
 */
export const verifyActorToken = (token: string, secret: string): Actor => {
  if (secret.length < 32) {
    throw new ApiError(
      500,
      "AUTH_CONFIG_ERROR",
      "API authentication is not configured correctly.",
    );
  }

  if (!TOKEN_PATTERN.test(token)) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }

  const [encodedPayload, suppliedSignature] = token.split(".");
  const expectedSignature = createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");

  if (!safeEqual(suppliedSignature, expectedSignature)) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    );
  } catch {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }

  const payload = parsed as Record<string, unknown>;
  const { userId, email, role, aud, exp } = payload;

  if (
    aud !== ACTOR_AUDIENCE ||
    typeof userId !== "string" ||
    !userId.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    !isActorRole(role) ||
    typeof exp !== "number" ||
    !Number.isInteger(exp)
  ) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }

  if (exp <= Math.floor(Date.now() / 1000)) {
    throw new ApiError(
      401,
      "SESSION_EXPIRED",
      "Your session expired. Reload the page and try again.",
    );
  }

  return {
    userId: userId.trim(),
    email: email.trim().toLowerCase(),
    role,
  };
};

/** Requires a valid web-minted actor token and attaches the actor to the request. */
export const requireActor = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  try {
    const secret = process.env.API_INTERNAL_SECRET?.trim();

    if (!secret) {
      throw new ApiError(
        500,
        "AUTH_CONFIG_ERROR",
        "API authentication is not configured.",
      );
    }

    const token = readActorToken(req);

    if (!token) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
    }

    (req as RequestWithActor).actor = verifyActorToken(token, secret);
    next();
  } catch (error) {
    next(error);
  }
};

/** Restricts a route to one or more roles from the verified actor token. */
export const requireRole =
  (...roles: ActorRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const actor = getRequestActor(req);

      if (!roles.includes(actor.role)) {
        throw new ApiError(
          403,
          "FORBIDDEN",
          "You do not have access to this action.",
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };

/** Reads the verified actor; a missing actor means the route was not protected. */
export const getRequestActor = (req: Request): Actor => {
  const actor = (req as RequestWithActor).actor;

  if (!actor) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }

  return actor;
};
