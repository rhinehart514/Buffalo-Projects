import { createHash } from "node:crypto";

/** What we keep of a link, invite or sign-in token; the token itself is never stored. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
