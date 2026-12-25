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
 * The worst a skip can do is show a local posting a week late. A posting is skipped only when its page named a town known to be
 * elsewhere on two days, and never once it has been local. Anything else (a
 * failed read, a vague place, a missing or damaged file) costs reads.
 */

/** A remembered posting is read again within this many days, a share each run. */
const RECHECK_DAYS = 7;
/** Reads this far apart are two days' reads, not one bad day read twice. */
const SECOND_READ_HOURS = 20;
/** How long a posting gone from the listing is still known to have been local. */
const LOCAL_HISTORY_DAYS = 30;

/**
 * New York towns outside Western New York that a posting can be skipped for.
 * A page naming any other place is read every run, so a vague or new label
 * never hides a posting; adding a town here only saves its reads.
 */
export const TOWNS_ELSEWHERE: readonly string[] = [
  // Monroe County
  ...["Brighton", "Brockport", "Chili", "Churchville", "East Rochester"],
  ...["Fairport", "Gates", "Greece", "Hamlin", "Henrietta", "Hilton"],
  ...["Honeoye Falls", "Irondequoit", "Mendon", "North Chili", "Ogden"],
  ...["Parma", "Penfield", "Perinton", "Pittsford", "Rochester", "Rush"],
  ...["Scottsville", "Spencerport", "Webster", "West Henrietta"],
  // Ontario, Wayne, Livingston, Yates and Seneca counties
  ...["Avon", "Bloomfield", "Caledonia", "Canandaigua", "Clifton Springs"],
  ...["Clyde", "Dansville", "Dundee", "East Bloomfield", "Farmington"],
  ...["Geneseo", "Geneva", "Honeoye", "Lima", "Livonia", "Lyons", "Macedon"],
  ...["Marion", "Mount Morris", "Naples", "Newark", "Palmyra", "Penn Yan"],
  ...["Phelps", "Seneca Falls", "Shortsville", "Sodus", "Victor", "Walworth"],
  ...["Waterloo", "Williamson", "Wolcott"],
  // St. Lawrence County
  ...["Canton", "Gouverneur", "Massena", "Norfolk", "Norwood", "Ogdensburg"],
  ...["Potsdam"],
];
const ELSEWHERE = new Set(TOWNS_ELSEWHERE.map((town) => town.toLowerCase()));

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
  /** "unknown" when the page names no listed town, which proves nothing. */
  place: "local" | "outside" | "unknown";
  /** The last published snapshot listed it, so it was local until now. */
  published: boolean;
}

/** True when the page's own town and state fields name a listed town. */
function isElsewhere(location: RawJobPosting["location"]): boolean {
  const record = recordValue(location);
  const town = stringField(record, "city")?.toLowerCase();
  const state = stringField(record, "region");
  return Boolean(
    town && state && ELSEWHERE.has(town) && usStateCode(state) === "NY",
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
      : isElsewhere(raw.location)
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
      z.object({
        /** The first of the unbroken reads that placed it elsewhere. */
        firstReadAt: z.iso.datetime(),
        readAt: z.iso.datetime(),
        lastmod: z.string().nullable(),
      }),
    ),
    /** Postings that have been local, with when each was last listed. */
    local: z.record(z.string(), z.iso.datetime()),
  }),
);
type Memory = z.infer<typeof MemorySchema>;
type SourceMemory = Memory[string];
type RememberedPages = SourceMemory["pages"];

interface SourceOutsidePostings extends KnownOutsidePages {
  /**
   * Ends a scan: keeps what was skipped and adds the pages just read as
   * outside. A page that failed, moved here or left the listing drops out.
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
  const daysSince = (then: string) =>
    (now.getTime() - Date.parse(then)) / DAY_MS;
  const readAt = now.toISOString();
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
              if (!page) {
                return [];
              }
              const age = daysSince(page.readAt);
              const readsSpan =
                Date.parse(page.readAt) - Date.parse(page.firstReadAt);
              return page.lastmod === lastmod &&
                readsSpan >= (SECOND_READ_HOURS / 24) * DAY_MS &&
                age >= 0 &&
                // Half a day early, so a run a minute sooner isn't a day late.
                age < RECHECK_DAYS - 0.5
                ? [{ url, page }]
                : [];
            })
            .sort((a, b) => a.page.readAt.localeCompare(b.page.readAt));
          // The oldest reads go first, a seventh a run, so pages first read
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
          const stored = memory.get(sourceId);
          // What was local outlives a change of rules: it only adds reads.
          const local = new Map(
            Object.entries(stored?.local ?? {}).filter(
              ([url, listedAt]) =>
                listed.has(url) || daysSince(listedAt) <= LOCAL_HISTORY_DAYS,
            ),
          );
          for (const { url, place, published } of reads) {
            if (place === "local" || published) {
              local.set(url, readAt);
            }
          }
          for (const url of listed.keys()) {
            if (local.has(url)) {
              local.set(url, readAt);
            }
          }
          for (const { url, place } of reads) {
            const entry = listed.get(url);
            if (!entry || place !== "outside" || local.has(url)) {
              continue;
            }
            // An earlier read counts even under older rules: these agree.
            const earlier = stored?.pages[url];
            pages[url] = {
              firstReadAt:
                earlier?.lastmod === entry.lastmod
                  ? earlier.firstReadAt
                  : readAt,
              readAt,
              lastmod: entry.lastmod,
            };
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
