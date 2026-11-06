import crypto from "node:crypto";

import type { WorkEntrySource } from "@buffalo/schema";

/**
 * Deterministic WorkEntry id: `hash(builderId + source + sourceRef)`.
 * Guarantees at most one WorkEntry per external event.
 */
export function workEntryId(
  builderId: string,
  source: WorkEntrySource,
  sourceRef: string,
): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${builderId}|${source}|${sourceRef}`)
    .digest("hex");
  // 32 hex chars is plenty for collision resistance + shorter than full 64.
  return `we_${hash.slice(0, 32)}`;
}
