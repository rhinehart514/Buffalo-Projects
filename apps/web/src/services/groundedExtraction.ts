// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GROUNDED EXTRACTION
// Every published value is an exact span of its source. Code proposes the
// spans and Jev picks among them (src/services/propose.ts); this module holds
// the quote check that confirms a span is really in the source, and the
// content-hash cache that keeps each decision stable between runs.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { z } from "zod";

const cachedJsonSchema = z.json();
export type CachedJsonValue = z.infer<typeof cachedJsonSchema>;

/** Folds typography, Markdown markup, whitespace, and case. */
export function normalizeForQuote(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”‟]/g, '"')
    .replace(/[–—−]/g, "-")
    .replace(/[*_`#>|[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isQuoted(quote: string, source: string): boolean {
  const needle = normalizeForQuote(quote);
  return needle.length > 0 && normalizeForQuote(source).includes(needle);
}

export interface ExtractionCache {
  read(key: string): Promise<CachedJsonValue | undefined>;
  write(key: string, value: CachedJsonValue): Promise<void>;
}

/** One JSON file per decision; CI persists the directory between runs. */
export function fileExtractionCache(directory: string): ExtractionCache {
  const path = (key: string) => join(directory, `${key}.json`);
  return {
    async read(key) {
      try {
        return cachedJsonSchema.parse(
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
