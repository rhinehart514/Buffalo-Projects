import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { z } from "zod";

import { recordValue, stringField } from "./collectors/http";
import type { KnownOutsidePages, ListedPage } from "./collectors/types";
import { isCollectedPlace } from "./jobScope";
import type { NormalizedJobPosting } from "./schema";
import type { RawJobPosting } from "./types";

import { usStateCode } from "@/places/geography";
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
 * A posting that was local is read every run until the page has said otherwise
 * for a week: a site that misstates its places for a few days would otherwise
 * hide them until the recheck.
 */

/** A remembered posting is read again by the first run this long after its last read. */
const RECHECK_DAYS = 30;
/** How long a page must keep saying a once-local posting is elsewhere. */
const MOVED_AWAY_DAYS = 7;
/** How long a posting gone from the listing is still known to have been local. */
const LOCAL_HISTORY_DAYS = 30;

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
  /** "unknown" when the page names no clear town, which proves nothing. */
  place: "local" | "outside" | "unknown";
  /** The last published snapshot listed it, so it was local until now. */
  published: boolean;
}

/** Up to four words of letters, as in "Clifton Springs" or "St. Mary's". */
const TOWN_NAME = /^\p{L}[\p{L}.'’-]*(?: \p{L}[\p{L}.'’-]*){0,3}$/u;
/** Words of a town field that holds a region, a building or no one place. */
const NOT_A_TOWN =
  /\b(?:multiple|various|varies|several|all|any|other|many|locations?|sites?|places?|county|counties|regions?|regional|areas?|district|state|statewide|nationwide|upstate|downstate|finger lakes|southern tier|new york|remote|hybrid|virtual|home|onsite|on-site|unknown|unspecified|undisclosed|none|tbd|tba|campus|hospital|clinic|medical|health|building|office|offices|headquarters|corporate|street|avenue|road|suite|floor)\b/iu;

/**
 * True when the page's own town field is clearly one town, with its state. The
 * rules list only WNY's towns, so anything doubtful is read again instead.
 */
function namesTown(location: RawJobPosting["location"]): boolean {
  const record = recordValue(location);
  const town = stringField(record, "city");
  const state = stringField(record, "region");
  return Boolean(
    town &&
    state &&
    usStateCode(state) &&
    TOWN_NAME.test(town) &&
    !NOT_A_TOWN.test(town) &&
    !usStateCode(town),
  );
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

const MemorySchema = z.record(
  z.string(),
  z.object({
    rules: z.string(),
    pages: z.record(
      z.string(),
      z.object({ readAt: z.iso.datetime(), lastmod: z.string().nullable() }),
    ),
    /** Postings that have been local. */
    local: z.record(
      z.string(),
      z.object({
        listedAt: z.iso.datetime(),
        /** When the page first said otherwise; null while it hasn't. */
        elsewhereSince: z.iso.datetime().nullable(),
      }),
    ),
  }),
);
type Memory = z.infer<typeof MemorySchema>;
type SourceMemory = Memory[string];
type RememberedPages = SourceMemory["pages"];

interface SourceOutsidePostings extends KnownOutsidePages {
  /**
   * Ends a scan: keeps what was skipped and adds the pages just read as
   * outside, once a week of reads agrees if they were local. A page that
   * failed, moved here or left the listing drops out.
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
          const readAt = now.toISOString();
          const daysSince = (then: string) =>
            (now.getTime() - Date.parse(then)) / DAY_MS;
          // Past places outlive a change of rules: they only add reads.
          const local = new Map(
            Object.entries(memory.get(sourceId)?.local ?? {})
              .map(
                ([url, past]) =>
                  [
                    url,
                    listed.has(url) ? { ...past, listedAt: readAt } : past,
                  ] as const,
              )
              .filter(
                ([, past]) => daysSince(past.listedAt) <= LOCAL_HISTORY_DAYS,
              ),
          );
          for (const { url, place, published } of reads) {
            const entry = listed.get(url);
            if (!entry) {
              continue;
            }
            if (place === "local" || (published && !local.has(url))) {
              local.set(url, { listedAt: readAt, elsewhereSince: null });
            }
            if (place !== "outside") {
              continue;
            }
            const past = local.get(url);
            if (past && !past.elsewhereSince) {
              local.set(url, { ...past, elsewhereSince: readAt });
            } else if (
              !past?.elsewhereSince ||
              daysSince(past.elsewhereSince) >= MOVED_AWAY_DAYS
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
