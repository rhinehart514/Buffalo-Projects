import { z } from "zod";

import { parseJobSlug, readableJobSlug, slugify } from "./jobSlugs";

import { employerJobsPath } from "@/lib/pagePaths";
import { stableHash } from "@/lib/stableHash";

/**
 * Where a job URL goes once its posting leaves the snapshot. Job detail pages
 * are prebuilt from the snapshot, so a closed posting's URL would 404 and
 * lose the search traffic and links it earned. Instead it answers 301 to the
 * most specific page that is still there: the posting itself under a new
 * title, its employer's page, its role page, its field's page, or all jobs.
 *
 * The edge middleware cannot load the jobs snapshot or history (both are
 * megabytes), so `apps/web/scripts/build-job-redirects.ts` folds them into the small
 * table below at build time and in every data refresh.
 */

export const RetiredJobRedirectTableSchema = z.strictObject({
  /** The jobs snapshot the table was built from. */
  snapshotGeneratedAt: z.iso.datetime(),
  /** Every job slug with a detail page in that snapshot. */
  live: z.array(z.string()),
  /** `stableHash(readable slug)` of a past posting -> index into `targets`. */
  retired: z.record(z.string(), z.number().int().nonnegative()),
  /** Destination paths, each listed once. */
  targets: z.array(z.string().startsWith("/")),
  /** Employer page slugs, longest first, for URLs the history never saw. */
  employers: z.array(z.string()),
});
export type RetiredJobRedirectTable = z.infer<
  typeof RetiredJobRedirectTableSchema
>;

/**
 * Static `/jobs/<segment>` routes. Each could parse as a job slug
 * ("entry-level-it"), so the middleware never redirects them.
 */
export const JOB_ROUTE_SEGMENTS: ReadonlySet<string> = new Set([
  "employer",
  "entry-level-it",
  "full-time",
  "internships",
  "location",
  "no-degree",
  "part-time",
  "pay",
  "tech",
  "remote",
  "role",
  "search",
  "show",
  "sector",
]);

/** What the history kept about a past posting that the table needs. */
export interface RetiredPosting {
  readonly employer: string | null;
  readonly title: string | null;
  readonly sector: string;
  readonly occupation: { readonly code: string } | null;
  /** When it was last listed, for choosing among postings with one slug. */
  readonly lastListedAt: string;
}

export interface RetiredJobRedirectInputs {
  readonly snapshotGeneratedAt: string;
  readonly liveSlugs: readonly string[];
  readonly postings: readonly RetiredPosting[];
  /** Indexable role pages by O*NET-SOC code. */
  readonly rolePaths: ReadonlyMap<string, string>;
  /** Employer page slugs that currently exist. */
  readonly employerSlugs: readonly string[];
  /** Sector page slugs that currently exist. */
  readonly sectorSlugs: readonly string[];
}

function destinationFor(
  posting: RetiredPosting,
  inputs: RetiredJobRedirectInputs,
  employers: ReadonlySet<string>,
  sectors: ReadonlySet<string>,
): string {
  // Most searches that find a job page name its employer ("tops careers",
  // "roswell park jobs"), so the employer's page comes before the role's.
  const employer = posting.employer ? slugify(posting.employer) : null;
  if (employer && employers.has(employer)) {
    return employerJobsPath(employer);
  }
  const role = posting.occupation
    ? inputs.rolePaths.get(posting.occupation.code)
    : undefined;
  if (role) {
    return role;
  }
  const sector = slugify(posting.sector);
  return sectors.has(sector) ? `/jobs/sector/${sector}` : "/jobs";
}

/** Folds the snapshot and history into the middleware's table. */
export function buildRetiredJobRedirectTable(
  inputs: RetiredJobRedirectInputs,
): RetiredJobRedirectTable {
  const employers = new Set(inputs.employerSlugs);
  const sectors = new Set(inputs.sectorSlugs);
  // The latest posting under a readable slug decides where it goes.
  const latest = new Map<string, RetiredPosting>();
  for (const posting of inputs.postings) {
    const readable = readableJobSlug(
      posting.employer ?? "buffalo",
      posting.title ?? "opening",
    );
    const current = latest.get(readable);
    if (!current || posting.lastListedAt > current.lastListedAt) {
      latest.set(readable, posting);
    }
  }
  const targets: string[] = [];
  const targetIndex = new Map<string, number>();
  const retired: Record<string, number> = {};
  for (const [readable, posting] of [...latest.entries()].sort(
    ([left], [right]) => left.localeCompare(right),
  )) {
    const destination = destinationFor(posting, inputs, employers, sectors);
    let index = targetIndex.get(destination);
    if (index === undefined) {
      index = targets.length;
      targets.push(destination);
      targetIndex.set(destination, index);
    }
    retired[stableHash(readable)] = index;
  }
  return {
    snapshotGeneratedAt: inputs.snapshotGeneratedAt,
    live: [...new Set(inputs.liveSlugs)].sort(),
    retired,
    targets,
    employers: [...employers].sort(
      (left, right) => right.length - left.length || left.localeCompare(right),
    ),
  };
}

interface TableIndex {
  readonly live: ReadonlySet<string>;
  readonly liveByHash: ReadonlyMap<string, string>;
  readonly table: RetiredJobRedirectTable;
}

const indexes = new WeakMap<RetiredJobRedirectTable, TableIndex>();

function indexFor(table: RetiredJobRedirectTable): TableIndex {
  const cached = indexes.get(table);
  if (cached) {
    return cached;
  }
  const liveByHash = new Map<string, string>();
  for (const slug of table.live) {
    const parsed = parseJobSlug(slug);
    if (parsed) {
      liveByHash.set(parsed.hash, slug);
    }
  }
  const index = { live: new Set(table.live), liveByHash, table };
  indexes.set(table, index);
  return index;
}

/**
 * The path a `/jobs/<slug>` request should be sent to, or null to serve it
 * as is (a live posting, a static jobs route, a slug no posting or employer
 * matches, or not a job slug at all).
 */
export function retiredJobDestination(
  slug: string,
  table: RetiredJobRedirectTable,
): string | null {
  if (JOB_ROUTE_SEGMENTS.has(slug)) {
    return null;
  }
  const { live, liveByHash } = indexFor(table);
  if (live.has(slug)) {
    return null;
  }
  const parsed = parseJobSlug(slug);
  if (!parsed) {
    return null;
  }
  // Same posting, retitled by the employer: the hash is its source identity.
  const renamed = liveByHash.get(parsed.hash);
  if (renamed) {
    return `/jobs/${renamed}`;
  }
  const target = table.retired[stableHash(parsed.readable)];
  if (target !== undefined && table.targets[target]) {
    return table.targets[target];
  }
  // A slug no posting ever had and no employer prefixes stays a 404.
  const employer = table.employers.find((candidate) =>
    parsed.readable.startsWith(`${candidate}-`),
  );
  return employer ? employerJobsPath(employer) : null;
}

/** Campaign tags describe the old visit, not the page a redirect lands on. */
function withoutCampaignTags(search: URLSearchParams): URLSearchParams {
  const kept = new URLSearchParams();
  for (const [key, value] of search) {
    if (!key.toLowerCase().startsWith("utm_")) {
      kept.append(key, value);
    }
  }
  return kept;
}

/** The redirect URL for a request to a retired job page, or null. */
export function retiredJobRedirectUrl(
  url: URL,
  table: RetiredJobRedirectTable,
): URL | null {
  const match = /^\/jobs\/([^/]+)$/u.exec(url.pathname);
  if (!match) {
    return null;
  }
  const destination = retiredJobDestination(match[1]!, table);
  if (!destination) {
    return null;
  }
  const next = new URL(destination, url);
  next.search = withoutCampaignTags(url.searchParams).toString();
  return next;
}
