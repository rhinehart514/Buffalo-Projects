import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

import { z } from "zod";

import {
  SourcePageReadSchema,
  type SourcePageCache,
  type SourcePageRead,
} from "./sourcePage";

import { DAY_MS } from "@/time/duration";

/** Entries older than this are dropped when the cache is saved. */
const KEEP_MS = 7 * DAY_MS;

/**
 * Source page reads kept between refresh runs in one JSON file, so a daily
 * refresh asks each organizer's page for an event at most once a day.
 * Unreadable or malformed files start empty; the cache is never a source of
 * truth.
 */
export function fileSourcePageCache(
  path: string,
): SourcePageCache & { save(now?: Date): void } {
  const entries = new Map<string, SourcePageRead>();
  if (existsSync(path)) {
    try {
      const parsed = z
        .record(z.string(), z.unknown())
        .parse(JSON.parse(readFileSync(path, "utf8")));
      for (const [url, value] of Object.entries(parsed)) {
        const read = SourcePageReadSchema.safeParse(value);
        if (read.success) {
          entries.set(url, read.data);
        }
      }
    } catch {
      entries.clear();
    }
  }
  return {
    get: (url) => entries.get(url),
    set: (url, read) => {
      entries.set(url, read);
    },
    save(now = new Date()) {
      const kept = Object.fromEntries(
        [...entries].filter(
          ([, read]) =>
            now.getTime() - new Date(read.readAt).getTime() < KEEP_MS,
        ),
      );
      mkdirSync(dirname(path), { recursive: true });
      const temporary = `${path}.tmp`;
      writeFileSync(temporary, JSON.stringify(kept));
      renameSync(temporary, path);
    },
  };
}
