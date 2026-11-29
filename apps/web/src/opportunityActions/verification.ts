import { createHash } from "node:crypto";

import { z } from "zod";

import {
  acquireSource,
  type AcquisitionResult,
} from "../regionalDiscovery/acquire";

import {
  opportunitySchema,
  type ActionOpportunity,
  type OpportunityVerification,
} from "./contracts";

export interface VerificationOptions {
  acquire?: typeof acquireSource;
  now?: () => number;
  cache?: boolean;
}
const cache = new Map<
  string,
  { until: number; value: OpportunityVerification }
>();
function normalized(value: string): string {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
type JsonValue = z.infer<ReturnType<typeof z.json>>;
const jsonObjectSchema = z.record(z.string(), z.json());
const jsonArraySchema = z.array(z.json());
function atPath(
  value: JsonValue,
  path: readonly (string | number)[],
): JsonValue | undefined {
  let current: JsonValue | undefined = value;
  for (const key of path) {
    if (["__proto__", "prototype", "constructor"].includes(String(key))) {
      return undefined;
    }
    const index = z.number().int().nonnegative().safeParse(key);
    if (index.success) {
      const array = jsonArraySchema.safeParse(current);
      current = array.success ? array.data[index.data] : undefined;
    } else {
      const object = jsonObjectSchema.safeParse(current);
      current =
        object.success && Object.hasOwn(object.data, key)
          ? object.data[String(key)]
          : undefined;
    }
  }
  return current;
}
export async function verifyOpportunity(
  input: ActionOpportunity,
  options: VerificationOptions = {},
): Promise<OpportunityVerification> {
  const now = (options.now ?? Date.now)();
  const checkedAt = new Date(now).toISOString();
  const parsed = opportunitySchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "needs-review",
      checkedAt,
      reasons: ["Opportunity contract is invalid."],
      sources: [],
    };
  }
  const opportunity = parsed.data;
  if (
    now >= Date.parse(opportunity.validUntil) ||
    (opportunity.deadline && now >= Date.parse(opportunity.deadline))
  ) {
    return {
      status: "expired",
      checkedAt,
      reasons: ["This opportunity is past its publication window or deadline."],
      sources: [],
    };
  }
  const key = createHash("sha256")
    .update(JSON.stringify(opportunity))
    .digest("hex");
  const useCache = options.cache !== false && !options.acquire && !options.now;
  const hit = cache.get(key);
  if (useCache && hit && hit.until > now) {
    return globalThis.structuredClone(hit.value);
  }
  const sources = await Promise.all(
    opportunity.sources.map(async (source) => {
      let result: AcquisitionResult;
      try {
        result = await (options.acquire ?? acquireSource)(source.url, {
          timeoutMs: 15000,
          maxBytes: 256_000,
        });
      } catch {
        return {
          id: source.id,
          url: source.url,
          status: "unavailable" as const,
          checkedAt,
        };
      }
      if (result.status !== "ok" || result.body === undefined) {
        return {
          id: source.id,
          url: source.url,
          status: "unavailable" as const,
          checkedAt,
        };
      }
      const body = result.body;
      let document: JsonValue = null;
      try {
        document = z.json().parse(JSON.parse(body));
      } catch {
        document = null;
      }
      let text: string | undefined;
      const passed = source.checks.every((check) =>
        check.kind === "json-field"
          ? Object.is(atPath(document, check.path), check.expected)
          : (text ??= normalized(body)).includes(normalized(check.expected)),
      );
      return {
        id: source.id,
        url: source.url,
        status: passed ? ("verified" as const) : ("changed" as const),
        checkedAt,
        contentHash: createHash("sha256").update(body).digest("hex"),
      };
    }),
  );
  const value: OpportunityVerification = {
    status: sources.some((source) => source.status === "unavailable")
      ? "unavailable"
      : sources.some((source) => source.status === "changed")
        ? "needs-review"
        : "verified",
    checkedAt,
    sources,
    reasons: sources
      .filter((source) => source.status !== "verified")
      .map(
        (source) =>
          `${source.id}: ${source.status === "changed" ? "source evidence changed and needs review" : "current source could not be checked"}`,
      ),
  };
  if (useCache) {
    if (cache.size >= 128) {
      cache.delete(cache.keys().next().value ?? "");
    }
    cache.set(key, {
      until: Math.min(
        now + (value.status === "verified" ? 300000 : 10000),
        Date.parse(opportunity.validUntil),
        opportunity.deadline ? Date.parse(opportunity.deadline) : Infinity,
      ),
      value: globalThis.structuredClone(value),
    });
  }
  return value;
}
