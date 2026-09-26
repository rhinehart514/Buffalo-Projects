import { createHash } from "node:crypto";

import { z } from "zod";

import { recordSchema, type IntelligenceRecord } from "./contracts";

type Json = z.infer<ReturnType<typeof z.json>>;
function isJsonObject(value: Json): value is { [key: string]: Json } {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function canonicalJson(value: Json): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (isJsonObject(value)) {
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}
/**
 * JSON with object keys sorted, so equal states always hash equally.
 * Like JSON.stringify, undefined properties are dropped.
 */
export function stableJson<T>(value: T): string {
  const encoded = JSON.stringify(value);
  if (encoded === undefined) {
    throw new TypeError("State must contain JSON values only");
  }
  return canonicalJson(z.json().parse(JSON.parse(encoded)));
}
export function stateHash<T>(value: T): string {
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
