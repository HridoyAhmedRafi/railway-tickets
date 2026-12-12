/** The audience claim carried by the web-to-API actor token. */
export const ACTOR_AUDIENCE = "rtbs-api";

export type ActorRole = "passenger" | "train_operator" | "admin";

export const ACTOR_ROLES: readonly ActorRole[] = [
  "passenger",
  "train_operator",
  "admin",
];

export interface Actor {
  userId: string;
  email: string;
  role: ActorRole;
}

export function isActorRole(value: unknown): value is ActorRole {
  return (
    typeof value === "string" &&
    (ACTOR_ROLES as readonly string[]).includes(value)
  );
}
