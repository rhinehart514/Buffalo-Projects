import { createHash } from "node:crypto";

import { recordSchema, type IntelligenceRecord } from "./contracts";

export function stableJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableJson).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`)
      .join(",")}}`;
  }
  const encoded = JSON.stringify(value);
  if (encoded === undefined) {
    throw new TypeError("State must contain JSON values only");
  }
  return encoded;
}
export function stateHash(value: unknown): string {
  return createHash("sha256").update(stableJson(value)).digest("hex");
}
export function recordIdentity(kind: string, domainId: string): string {
  return stateHash([kind, domainId]);
}
export function sealRecord(
  value: Omit<IntelligenceRecord, "id" | "version">,
): IntelligenceRecord {
  value = recordSchema.omit({ id: true, version: true }).parse(value);
  const id = recordIdentity(value.kind, value.domainId);
  // Freshness updates are observations, not content changes worth notifying about.
  const version = stateHash({
    ...value,
    evidence: value.evidence.map(
      ({ observedAt: _time, ...evidence }) => evidence,
    ),
  });
  return recordSchema.parse({ ...value, id, version });
}
