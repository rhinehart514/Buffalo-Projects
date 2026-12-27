import { createHash } from "node:crypto";

/** A short stable name for something, from which it can't be read back. */
export function markOf(length: number, ...parts: readonly string[]): string {
  return createHash("sha256")
    .update(JSON.stringify(parts))
    .digest("base64url")
    .slice(0, length);
}
