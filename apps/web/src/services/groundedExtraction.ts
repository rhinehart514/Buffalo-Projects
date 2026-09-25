// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GROUNDED EXTRACTION
// Schema-typed LLM extraction where every value carries the source text
// that states it. Code, not the model, decides whether that text is real.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { z, type ZodType } from "zod";

import {
  createStructuredResponse,
  MODELS,
  type ModelId,
  type TokenUsage,
} from "./openaiClient";

/**
 * Wraps a value schema as `{ value, quote }`. Both are nullable because
 * strict structured outputs require every key; null means "SOURCE is silent".
 */
export function grounded<T extends ZodType>(value: T) {
  return z.object({
    value: value.nullable(),
    quote: z
      .string()
      .nullable()
      .describe(
        "Exact text copied from SOURCE that states this value, or null when SOURCE does not state it",
      ),
  });
}

export interface Grounded<T> {
  value: T | null;
  quote: string | null;
}

/** Folds the differences models introduce when copying text. */
export function normalizeForQuote(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/[*_`#>|[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isQuoted(quote: string, source: string): boolean {
  const needle = normalizeForQuote(quote);
  return needle.length > 0 && normalizeForQuote(source).includes(needle);
}

/** Names of fields that assert a value without a quote found in `source`. */
export function ungroundedFields(
  record: Record<string, Grounded<unknown>>,
  source: string,
): string[] {
  return Object.entries(record)
    .filter(
      ([, field]) =>
        field.value !== null &&
        (field.quote === null || !isQuoted(field.quote, source)),
    )
    .map(([name]) => name);
}

export interface ExtractionCache {
  read(key: string): Promise<unknown>;
  write(key: string, value: unknown): Promise<void>;
}

/** One JSON file per extraction; CI persists the directory between runs. */
export function fileExtractionCache(directory: string): ExtractionCache {
  const path = (key: string) => join(directory, `${key}.json`);
  return {
    async read(key) {
      try {
        return JSON.parse(await readFile(path(key), "utf8")) as unknown;
      } catch {
        return undefined;
      }
    },
    async write(key, value) {
      await mkdir(directory, { recursive: true });
      await writeFile(path(key), `${JSON.stringify(value)}\n`, "utf8");
    },
  };
}

export interface ExtractionRequest<T> {
  schema: ZodType<T>;
  schemaName: string;
  instructions: string;
  source: string;
  sourceUrl: string;
  model?: ModelId;
  maxOutputTokens?: number;
  cache?: ExtractionCache;
  create?: typeof createStructuredResponse;
}

export interface ExtractionResult<T> {
  output: T;
  cached: boolean;
  usage: TokenUsage | null;
}

/**
 * Anything that changes the answer is part of the key, so editing the schema,
 * the prompt, the model, or the page invalidates exactly the affected entries.
 */
export function extractionCacheKey(
  request: ExtractionRequest<unknown>,
): string {
  return contentHash([
    request.model ?? MODELS.FAST,
    request.schemaName,
    JSON.stringify(z.toJSONSchema(request.schema)),
    request.instructions,
    request.sourceUrl,
    request.source,
  ]);
}

export function contentHash(parts: readonly string[]): string {
  return createHash("sha256").update(parts.join("\0")).digest("hex");
}

export async function extractFromSource<T>(
  request: ExtractionRequest<T>,
): Promise<ExtractionResult<T>> {
  const key = extractionCacheKey(request as ExtractionRequest<unknown>);
  const cached = await request.cache?.read(key);
  if (cached !== undefined) {
    const parsed = request.schema.safeParse(cached);
    if (parsed.success) {
      return { output: parsed.data, cached: true, usage: null };
    }
  }
  const { output, usage } = await (request.create ?? createStructuredResponse)({
    model: request.model ?? MODELS.FAST,
    schema: request.schema,
    schemaName: request.schemaName,
    // Static instructions first so the provider can cache the shared prefix.
    instructions: request.instructions,
    input: `SOURCE (${request.sourceUrl}):\n${request.source}`,
    maxOutputTokens: request.maxOutputTokens ?? 4_000,
  });
  await request.cache?.write(key, output);
  return { output, cached: false, usage };
}
