import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { z } from "zod";

import { recordValue, stringField } from "./collectors/http";
import { isCollectedPlace } from "./jobScope";
import type { NormalizedJobPosting } from "./schema";
import type { RawJobPosting } from "./types";

import { usStateCode } from "@/places/geography";
import { buffaloDayNumber } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/**
 * Postings a source lists whose own page placed them outside Western New
 * York. Where the listing itself names no place (Rochester Regional Health's
 * sitemap), every page had to be read every run to publish a few: 1,329 pages
 * at one a second for 45 postings. A remembered posting is not read again
 * until its turn comes, its listed date changes, or the rules do.
 *
 * Only a page that was read and named a town elsewhere is remembered, so a
 * failed read, a missing file or a damaged one costs reads and never a posting.
 * A posting that was local needs a second day's read to agree: a site that
 * misstates its places for one day would otherwise hide them until the recheck.
 */

/** A remembered posting is read again by the first run this long after its last read. */
const RECHECK_DAYS = 30;

/**
 * The code that decides where a posting is, from `apps/web/src`. A change to
 * any of it forgets everything, because the old answers came from old rules.
 */
export const OUTSIDE_RULE_FILES = [
  "jobs/collectors/http.ts",
  "jobs/collectors/jsonld.ts",
  "jobs/collectors/jsonldSitemap.ts",
  "jobs/jobScope.ts",
  "jobs/normalize.ts",
  "jobs/outsidePostings.ts",
  "jobs/workMode.ts",
  "lib/http/jsonScriptPayloads.ts",
  "places/geography.ts",
  "places/wnyMunicipalities.ts",
] as const;

export function outsideRulesFingerprint(
  readSource: (path: string) => string,
): string {
  const hash = createHash("sha256");
  for (const path of OUTSIDE_RULE_FILES) {
    hash.update(`${path}\0${readSource(path)}\0`);
  }
  return hash.digest("hex");
}

/** What one read of a posting's page said about where it is. */
interface PlacedRead {
  url: string;
  /** "unknown" when the page names no town, which proves nothing. */
  place: "local" | "outside" | "unknown";
  /** The last published snapshot listed it, so it was local until now. */
  published: boolean;
}

/** The page's own town field, unless it holds a state, a zip or a street. */
function namesTown(location: RawJobPosting["location"]): boolean {
  const town = stringField(recordValue(location), "city");
  return Boolean(town && !/\d/u.test(town) && usStateCode(town) === null);
}

export function placedReads(
  rawJobs: readonly RawJobPosting[],
  normalized: readonly NormalizedJobPosting[],
  publishedIds: ReadonlySet<string | null>,
): PlacedRead[] {
  return normalized.flatMap((job, index) => {
    const raw = rawJobs[index];
    if (!raw?.url) {
      return [];
    }
    const place = isCollectedPlace(job)
      ? "local"
      : namesTown(raw.location)
        ? "outside"
        : "unknown";
    return [
      {
        url: raw.url,
        place,
        published: job.id !== null && publishedIds.has(job.id),
      },
    ];
  });
}

interface ListedPage {
  url: string;
  /** The date the listing gives the page, as written; null when it gives none. */
  lastmod: string | null;
}

const MemorySchema = z.record(
  z.string(),
  z.object({
    rules: z.string(),
    pages: z.record(
      z.string(),
      z.object({ readAt: z.iso.datetime(), lastmod: z.string().nullable() }),
    ),
    /**
     * Listed postings that have been local, with when a page first said
     * otherwise; null while they still are.
     */
    local: z.record(z.string(), z.iso.datetime().nullable()),
  }),
);
type Memory = z.infer<typeof MemorySchema>;
type SourceMemory = Memory[string];
type RememberedPages = SourceMemory["pages"];

export interface SourceOutsidePostings {
  /** The listed pages that need no read this run. */
  skip(listed: readonly ListedPage[]): ReadonlySet<string>;
  /**
   * Ends a scan: keeps what was skipped and adds the pages just read as
   * outside, once a second day agrees if they were local. A page that failed,
   * moved here or left the listing drops out.
   */
  remember(reads: readonly PlacedRead[]): void;
}

export interface OutsidePostings {
  /** `rules` is what decides this source's postings besides the shared code. */
  forSource(sourceId: string, rules: string): SourceOutsidePostings;
  /** Reads every page next run: this scan's answers can't be trusted. */
  forget(sourceId: string): void;
  save(): void;
}

function readMemory(path: string): Memory {
  try {
    return MemorySchema.parse(JSON.parse(readFileSync(path, "utf8")));
  } catch {
    return {};
  }
}

export function fileOutsidePostings(
  path: string,
  sourceRoot: string,
  now: Date,
): OutsidePostings {
  const memory = new Map(Object.entries(readMemory(path)));
  const code = outsideRulesFingerprint((file) =>
    readFileSync(join(sourceRoot, file), "utf8"),
  );
  return {
    forSource(sourceId, sourceRules) {
      const rules = createHash("sha256")
        .update(`${code}\0${sourceRules}`)
        .digest("hex");
      let scan: {
        listed: ReadonlyMap<string, ListedPage>;
        kept: RememberedPages;
      } | null = null;
      return {
        skip(listed) {
          const stored = memory.get(sourceId);
          const pages = stored?.rules === rules ? stored.pages : {};
          const current = listed
            .flatMap(({ url, lastmod }) => {
              const page = pages[url];
              const age = page ? now.getTime() - Date.parse(page.readAt) : -1;
              return page &&
                page.lastmod === lastmod &&
                age >= 0 &&
                age < RECHECK_DAYS * DAY_MS
                ? [{ url, page }]
                : [];
            })
            .sort((a, b) => a.page.readAt.localeCompare(b.page.readAt));
          // The oldest reads go first, a thirtieth a run, so pages first read
          // together don't all come due on one day.
          const kept = Object.fromEntries(
            current
              .slice(Math.ceil(current.length / RECHECK_DAYS))
              .map(({ url, page }) => [url, page]),
          );
          scan = {
            listed: new Map(listed.map((entry) => [entry.url, entry])),
            kept,
          };
          return new Set(Object.keys(kept));
        },
        remember(reads) {
          // No listing was read, so nothing was learned.
          if (!scan) {
            return;
          }
          const { listed } = scan;
          const pages = { ...scan.kept };
          // Past places outlive a change of rules: they only add reads.
          const local = new Map(
            Object.entries(memory.get(sourceId)?.local ?? {}).filter(([url]) =>
              listed.has(url),
            ),
          );
          const readAt = now.toISOString();
          for (const { url, place, published } of reads) {
            const entry = listed.get(url);
            if (!entry) {
              continue;
            }
            if (place === "local" || (published && !local.has(url))) {
              local.set(url, null);
            }
            if (place !== "outside") {
              continue;
            }
            const doubtedAt = local.get(url);
            if (doubtedAt === null) {
              local.set(url, readAt);
            } else if (
              doubtedAt === undefined ||
              buffaloDayNumber(now.getTime()) >
                buffaloDayNumber(Date.parse(doubtedAt))
            ) {
              local.delete(url);
              pages[url] = { readAt, lastmod: entry.lastmod };
            }
          }
          memory.set(sourceId, {
            rules,
            pages,
            local: Object.fromEntries(local),
          });
        },
      };
    },
    forget(sourceId) {
      const stored = memory.get(sourceId);
      if (stored) {
        memory.set(sourceId, { ...stored, pages: {} });
      }
    },
    save() {
      const temporary = `${path}.${process.pid}.tmp`;
      try {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(temporary, JSON.stringify(Object.fromEntries(memory)));
        renameSync(temporary, path);
      } catch (error) {
        // The last good file stays; losing this one only costs reads.
        console.warn("Could not save the postings known to be outside", error);
      }
    },
  };
}
