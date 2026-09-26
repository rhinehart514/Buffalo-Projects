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
  read(key: string): Promise<CachedJsonValue | undefined>;
  write<T>(key: string, value: T): Promise<void>;
}

const CachedJsonSchema = z.json();
export type CachedJsonValue = z.infer<typeof CachedJsonSchema>;

/** One JSON file per extraction; CI persists the directory between runs. */
export function fileExtractionCache(directory: string): ExtractionCache {
  const path = (key: string) => join(directory, `${key}.json`);
  return {
    async read(key) {
      try {
        return CachedJsonSchema.parse(
          JSON.parse(await readFile(path(key), "utf8")),
        );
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

export interface BatchItem {
  id: string;
  /** Everything the model sees about the item; the cache key hashes it. */
  text: string;
}

export interface BatchStats {
  calls: number;
  cacheHits: number;
  inputTokens: number;
  outputTokens: number;
}

export interface BatchRequest<V extends { id: string }> {
  items: readonly BatchItem[];
  /** One verdict per item; the model must echo the item's id. */
  verdict: ZodType<V>;
  schemaName: string;
  instructions: string;
  batchSize: number;
  cache?: ExtractionCache;
  /** null means cache only: uncached items come back as pending. */
  create: typeof createStructuredResponse | null;
  model?: ModelId;
}

export interface BatchResult<V> {
  verdicts: Map<string, V>;
  /** Items with no verdict: no model available, or the model skipped them. */
  pending: string[];
  stats: BatchStats;
}

/**
 * Asks for one verdict per item, many items per call. Verdicts are cached per
 * item by content, so an unchanged item is never sent again no matter which
 * batch it lands in. Callers still verify every verdict against the item.
 */
export async function batchedVerdicts<V extends { id: string }>(
  request: BatchRequest<V>,
): Promise<BatchResult<V>> {
  const model = request.model ?? MODELS.FAST;
  const jsonSchema = JSON.stringify(z.toJSONSchema(request.verdict));
  const keyFor = (item: BatchItem) =>
    contentHash([
      model,
      request.schemaName,
      jsonSchema,
      request.instructions,
      item.text,
    ]);
  const verdicts = new Map<string, V>();
  const stats: BatchStats = {
    calls: 0,
    cacheHits: 0,
    inputTokens: 0,
    outputTokens: 0,
  };
  const uncached: BatchItem[] = [];
  for (const item of request.items) {
    const cached = request.verdict.safeParse(
      await request.cache?.read(keyFor(item)),
    );
    if (cached.success) {
      verdicts.set(item.id, { ...cached.data, id: item.id });
      stats.cacheHits += 1;
    } else {
      uncached.push(item);
    }
  }
  if (request.create) {
    const schema = z.object({ verdicts: z.array(request.verdict) });
    for (let index = 0; index < uncached.length; index += request.batchSize) {
      const batch = uncached.slice(index, index + request.batchSize);
      const byId = new Map(batch.map((item) => [item.id, item]));
      const { output, usage } = await request.create({
        model,
        schema,
        schemaName: request.schemaName,
        instructions: request.instructions,
        input: batch
          .map((item) => `ITEM ${item.id}\n${item.text}`)
          .join("\n\n---\n\n"),
        maxOutputTokens: 200 * batch.length + 500,
      });
      stats.calls += 1;
      stats.inputTokens += usage.inputTokens;
      stats.outputTokens += usage.outputTokens;
      for (const verdict of output.verdicts) {
        const item = byId.get(verdict.id);
        // Unknown ids and repeats are ignored; the first answer counts.
        if (!item || verdicts.has(item.id)) {
          continue;
        }
        verdicts.set(item.id, verdict);
        await request.cache?.write(keyFor(item), verdict);
      }
    }
  }
  return {
    verdicts,
    pending: request.items
      .filter((item) => !verdicts.has(item.id))
      .map((item) => item.id),
    stats,
  };
}
