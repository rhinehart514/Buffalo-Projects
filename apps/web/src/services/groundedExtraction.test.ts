import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  extractionCacheKey,
  grounded,
  isQuoted,
  ungroundedFields,
} from "./groundedExtraction";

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
