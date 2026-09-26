import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  batchedVerdicts,
  extractionCacheKey,
  grounded,
  isQuoted,
  ungroundedFields,
} from "./groundedExtraction";
import type {
  createStructuredResponse,
  StructuredResponseOptions,
} from "./openaiClient";

describe("grounded extraction", () => {
  const source =
    "Buffalo’s **Code & Coffee** meets at\n  Davis Hall — Room 101.";

  it("matches quotes across typography, Markdown, and whitespace", () => {
    expect(isQuoted("Buffalo's Code & Coffee", source)).toBe(true);
    expect(isQuoted("Davis Hall - Room 101", source)).toBe(true);
    expect(isQuoted("Davis Hall, Room 102", source)).toBe(false);
    expect(isQuoted("   ", source)).toBe(false);
  });

  it("names every field that asserts a value without a real quote", () => {
    expect(
      ungroundedFields(
        {
          name: { value: "Code & Coffee", quote: "Code & Coffee" },
          room: { value: "Room 202", quote: "Room 202" },
          host: { value: "UB", quote: null },
          time: { value: null, quote: null },
        },
        source,
      ),
    ).toEqual(["room", "host"]);
  });

  it("keys the cache on everything that can change the answer", () => {
    const request = {
      schema: z.object({ name: grounded(z.string()) }),
      schemaName: "v1",
      instructions: "extract",
      source,
      sourceUrl: "https://example.org/events",
    };
    const key = extractionCacheKey(request);

    expect(extractionCacheKey({ ...request })).toBe(key);
    expect(extractionCacheKey({ ...request, source: `${source}!` })).not.toBe(
      key,
    );
    expect(
      extractionCacheKey({ ...request, instructions: "extract all" }),
    ).not.toBe(key);
    expect(
      extractionCacheKey({
        ...request,
        schema: z.object({ title: grounded(z.string()) }),
      }),
    ).not.toBe(key);
  });
});

describe("batched verdicts", () => {
  const verdict = z.object({ id: z.string(), ok: z.boolean() });
  const items = [
    { id: "a", text: "first item" },
    { id: "b", text: "second item" },
    { id: "c", text: "third item" },
  ];
  const usage = {
    inputTokens: 1,
    outputTokens: 1,
    totalTokens: 2,
    model: "gpt-5.6-luna" as const,
  };

  it("keeps the first verdict per known id and leaves skipped items pending", async () => {
    const create = vi.fn(async <T>(options: StructuredResponseOptions<T>) => ({
      output: options.schema.parse({
        verdicts: [
          { id: "a", ok: true },
          { id: "a", ok: false },
          { id: "invented", ok: true },
          { id: "c", ok: false },
        ],
      }),
      usage,
    })) satisfies typeof createStructuredResponse;

    const result = await batchedVerdicts({
      items,
      verdict,
      schemaName: "test_v1",
      instructions: "judge",
      batchSize: 10,
      create,
    });

    expect([...result.verdicts]).toEqual([
      ["a", { id: "a", ok: true }],
      ["c", { id: "c", ok: false }],
    ]);
    expect(result.pending).toEqual(["b"]);
    expect(result.stats.calls).toBe(1);
  });

  it("answers from the cache alone when no model is available", async () => {
    const store = new Map<string, CachedJsonValue>();
    const cache = {
      read: async (key: string) => store.get(key),
      write: async <T>(key: string, value: T) => {
        store.set(key, z.json().parse(value));
      },
    };
    const create = vi.fn(async <T>(options: StructuredResponseOptions<T>) => ({
      output: options.schema.parse({ verdicts: [{ id: "a", ok: true }] }),
      usage,
    })) satisfies typeof createStructuredResponse;
    const request = {
      verdict,
      schemaName: "test_v1",
      instructions: "judge",
      batchSize: 10,
      cache,
    };
    await batchedVerdicts({ ...request, items, create });

    // Same text under a new id still hits: the key is the content.
    const result = await batchedVerdicts({
      ...request,
      items: [{ id: "renamed", text: "first item" }, items[1]!],
      create: null,
    });

    expect(result.verdicts.get("renamed")).toEqual({ id: "renamed", ok: true });
    expect(result.pending).toEqual(["b"]);
    expect(result.stats).toMatchObject({ calls: 0, cacheHits: 1 });
  });
});
