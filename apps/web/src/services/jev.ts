// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// JEV DECISIONS
// TypeSafe's Jev answers typed questions (choice, score, yes/no) with
// calibrated probabilities. It decides; it never supplies a published fact.
// Questions are built from the same zod enums the records use, answers are
// parsed with zod, and code acts on confidence through explicit gates.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { createHash } from "node:crypto";

import {
  choice,
  noul,
  score,
  TypeSafeClient,
  type EntryType,
  type Questions,
  type RequestOptions,
  type SystemOneRequest,
  type SystemOneResult,
} from "@typesafe-ai/sdk";
import { z } from "zod";

import type { ExtractionCache } from "./groundedExtraction";

export { choice, noul, score };

/** Answers to any request, keyed by question name. */
export type JevAnswers = SystemOneResult<Questions>["answers"];

/**
 * The one call Jev makes; tests inject a fake with the same signature. Per-call
 * options (a deadline signal) layer over the options the runner was built with.
 */
export type JevRunner = <const Q extends Questions>(
  request: SystemOneRequest<Q>,
  options?: RequestOptions,
) => Promise<SystemOneResult<Q>>;

let client: TypeSafeClient | null = null;

export function isJevConfigured(): boolean {
  return Boolean(process.env["TYPESAFE_API_KEY"]?.trim());
}

/**
 * The production runner, or null without TYPESAFE_API_KEY. Interactive
 * callers pass a tighter timeout and retry budget than the batch default.
 */
export function jevRunner(options?: RequestOptions): JevRunner | null {
  if (!isJevConfigured()) {
    return null;
  }
  client ??= new TypeSafeClient({ logLevel: "error" });
  const live = client;
  return (request, callOptions) =>
    live.systemOne(
      request,
      callOptions
        ? {
            ...options,
            ...callOptions,
            retry: { ...options?.retry, ...callOptions.retry },
          }
        : options,
    );
}

/**
 * A choice question whose labels are exactly a zod enum's options, so adding
 * an option to the record schema changes the question and its answer type.
 */
export function choiceFromEnum<const T extends readonly [string, ...string[]]>(
  instructions: EntryType,
  labels: T,
  describe: { readonly [K in T[number]]: string },
) {
  // SAFETY: `labels` is T, so each label is a T[number] key of `describe`,
  // and the entries cover exactly those keys.
  const criteria = Object.fromEntries(
    labels.map((label) => [label, describe[label as T[number]]]),
  ) as { [K in T[number]]: string };
  return choice(instructions, criteria);
}

const probability = z.number().min(0).max(1);

export const NoulAnswerSchema = z.object({
  type: z.literal("noul"),
  noul: probability,
});

export function choiceAnswerSchema<
  const T extends readonly [string, ...string[]],
>(labels: T) {
  return z.object({
    type: z.literal("choice"),
    choice: z.enum(labels),
    confidence: probability,
    probabilities: z.record(z.enum(labels), probability),
  });
}

export const ScoreAnswerSchema = z.object({
  type: z.literal("score"),
  score: z.number(),
  confidence: probability,
  probabilities: z.record(z.string(), probability),
});

/**
 * Where a probability lands relative to a decision's thresholds. Everything
 * between `reject` and `accept` is "unsure" and goes to a slower path (a
 * quote-checked LLM or a person), never straight to publication.
 */
export interface ConfidenceGate {
  accept: number;
  reject: number;
}

export type GateOutcome = "accept" | "unsure" | "reject";

export function gate(value: number, thresholds: ConfidenceGate): GateOutcome {
  if (value >= thresholds.accept) {
    return "accept";
  }
  return value <= thresholds.reject ? "reject" : "unsure";
}

export interface JevStats {
  calls: number;
  cacheHits: number;
  inputTokens: number;
  outputTokens: number;
}

export function emptyJevStats(): JevStats {
  return { calls: 0, cacheHits: 0, inputTokens: 0, outputTokens: 0 };
}

export function addJevStats(total: JevStats, add: JevStats): void {
  total.calls += add.calls;
  total.cacheHits += add.cacheHits;
  total.inputTokens += add.inputTokens;
  total.outputTokens += add.outputTokens;
}

/** Same state, questions, and model always map to the same cached decision. */
export function jevCacheKey(request: SystemOneRequest<Questions>): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        "jev",
        request.model ?? "jev-latest",
        request.state,
        request.questions,
      ]),
    )
    .digest("hex");
}

/**
 * Asks Jev once per distinct request, reusing cached answers so a daily run
 * does not flip decisions on unchanged inputs. Returns null when there is no
 * runner and nothing cached.
 */
export async function decide<const Q extends Questions>(
  request: SystemOneRequest<Q>,
  options: {
    run: JevRunner | null;
    cache?: ExtractionCache;
    stats?: JevStats;
  },
): Promise<SystemOneResult<Q>["answers"] | null> {
  const key = jevCacheKey(request);
  const cached = (await options.cache?.read(key)) as
    | SystemOneResult<Q>["answers"]
    | undefined;
  if (cached !== undefined) {
    if (options.stats) {
      options.stats.cacheHits += 1;
    }
    return cached;
  }
  if (!options.run) {
    return null;
  }
  const result = await options.run(request);
  if (options.stats) {
    options.stats.calls += 1;
    options.stats.inputTokens += result.usage.input_tokens;
    options.stats.outputTokens += result.usage.output_tokens;
  }
  await options.cache?.write(key, z.json().parse(result.answers));
  return result.answers;
}

/**
 * Spaces calls evenly so a run never exceeds `perMinute` requests, however
 * many are in flight. Jev's account limit is 1,200 requests a minute.
 */
export function rateLimited(
  run: JevRunner,
  perMinute: number,
  sleep: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms)),
): JevRunner {
  const interval = 60_000 / perMinute;
  let nextSlot = 0;
  return async (request) => {
    const now = Date.now();
    const slot = Math.max(now, nextSlot);
    nextSlot = slot + interval;
    if (slot > now) {
      await sleep(slot - now);
    }
    return run(request);
  };
}

/** Runs `worker` over `items` with at most `limit` in flight. */
export async function mapLimited<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function lane(): Promise<void> {
    while (next < items.length) {
      const index = next;
      next += 1;
      // SAFETY: index < items.length was checked by the loop condition.
      results[index] = await worker(items[index] as T);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, lane),
  );
  return results;
}
