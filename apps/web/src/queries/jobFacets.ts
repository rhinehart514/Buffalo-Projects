import type { BuffaloNowJob, BuffaloNowProjection } from "./buffaloNow";
import {
  collectionPayAnswer,
  COLLECTION_APPLICATION_ANSWER,
  collectionSummary,
} from "./collectionAnswers";
import { placeName } from "./employerCareers";
import {
  employerLocationPath,
  type HiringAnswer,
  listEmployerLocationPages,
} from "./employerCareers";
import {
  jobCollectionEvidence,
  jobCollectionFacts,
  nearbyJobTownSlugs,
  type JobCollectionLink,
  type JobCollectionProjection,
  type JobCollectionRelatedGroup,
} from "./jobCollections";

import { isTechOpening } from "@/jobs/occupations";
import { MIN_INDEXABLE_COLLECTION_JOBS } from "@/jobs/publicPresentation";
import { MIN_INDEXABLE_ROLE_JOBS, rolePath } from "@/jobs/roles";
import { counted, noun } from "@/lib/counted";
import { lastPathSegment } from "@/lib/pathSegment";
import { TITLE_LIMIT } from "@/lib/searchSnippet";
import { formatBuffaloDate } from "@/time/buffaloDate";

/**
 * Job pages cut by one published field instead of by employer, town, field or
 * role: part-time (Buffalo-wide and per town), remote and hybrid, no degree
 * required, tech occupations and internships, plus full-time and part-time town
 * pages. Each page lists only openings whose record
 * carries the field. A title alone never qualifies a job. A page is
 * indexable only while it has enough openings to be worth a search result,
 * and every answer on it is counted from its own openings.
 */

export type RegionalJobFacet =
  | "part-time"
  | "full-time"
  | "tech"
  | "remote"
  | "no-degree"
  | "internships";
export type JobFacet = RegionalJobFacet;

/** Buffalo-wide facet pages need this many openings to be listed in search. */
export const MIN_INDEXABLE_FACET_JOBS = 8;
/** Employment-type town pages need five matching openings to be listed in search. */
export const MIN_INDEXABLE_EMPLOYMENT_TOWN_JOBS = 5;
export const MIN_INDEXABLE_PART_TIME_TOWN_JOBS =
  MIN_INDEXABLE_EMPLOYMENT_TOWN_JOBS;
/**
 * "No degree required" is a classified attribute; below this confidence the
 * posting is left off, even though it passed the publishing gate.
 */
export const NO_DEGREE_MIN_CONFIDENCE = 0.9;

export function isPartTime(job: BuffaloNowJob): boolean {
  return job.employmentType === "part_time";
}

export function isRemoteOrHybrid(job: BuffaloNowJob): boolean {
  return job.workMode === "remote" || job.workMode === "hybrid";
}

export function needsNoDegree(job: BuffaloNowJob): boolean {
  const degree = job.attributes?.degree;
  return (
    degree?.value === "not_required" &&
    (degree.basis === "posting" ||
      (degree.confidence ?? 0) >= NO_DEGREE_MIN_CONFIDENCE)
  );
}

export function isInternship(job: BuffaloNowJob): boolean {
  return (
    job.employmentType === "internship" ||
    job.openingKind === "internship" ||
    job.opportunityKind === "internship" ||
    job.attributes?.seniority?.value === "intern"
  );
}

interface FacetDefinition {
  readonly path: string;
  readonly matches: (job: BuffaloNowJob) => boolean;
  /** Title case, for page titles: "Part-Time Jobs". */
  readonly titleLead: string;
  /** Sentence case, for headings: "Part-time jobs". */
  readonly heading: string;
  /** The facet as it reads after a count: "part-time opening". */
  readonly opening: readonly [one: string, many: string];
  /** "Who is hiring part-time in Amherst, NY?" */
  readonly whoQuestion: (scope: string) => string;
  /** "How much do part-time jobs in Amherst, NY pay?" */
  readonly payQuestion: (scope: string) => string;
  /** "What part-time jobs are open in Amherst, NY?" */
  readonly rolesQuestion: (scope: string) => string;
}

export const JOB_FACETS: Readonly<Record<JobFacet, FacetDefinition>> = {
  "full-time": {
    path: "/jobs/full-time",
    matches: (job) => job.employmentType === "full_time",
    titleLead: "Full-Time Jobs",
    heading: "Full-time jobs",
    opening: ["full-time opening", "full-time openings"],
    whoQuestion: (scope) => `Who is hiring full-time ${scope}?`,
    payQuestion: (scope) =>
      `What pay ranges do employers post for full-time jobs ${scope}?`,
    rolesQuestion: (scope) => `What full-time jobs are open ${scope}?`,
  },
  "part-time": {
    path: "/jobs/part-time",
    matches: isPartTime,
    titleLead: "Part-Time Jobs",
    heading: "Part-time jobs",
    opening: ["part-time opening", "part-time openings"],
    whoQuestion: (scope) => `Who is hiring part-time ${scope}?`,
    payQuestion: (scope) => `How much do part-time jobs ${scope} pay?`,
    rolesQuestion: (scope) => `What part-time jobs are open ${scope}?`,
  },
  tech: {
    path: "/jobs/tech",
    matches: (job) =>
      !!job.occupation && isTechOpening(job.occupation.code, job.title),
    titleLead: "Tech Jobs",
    heading: "Tech jobs",
    opening: ["tech opening", "tech openings"],
    whoQuestion: (scope) => `Who is hiring for tech jobs ${scope}?`,
    payQuestion: (scope) => `How much do tech jobs ${scope} pay?`,
    rolesQuestion: (scope) => `Which tech roles are open ${scope}?`,
  },
  remote: {
    path: "/jobs/remote",
    matches: isRemoteOrHybrid,
    titleLead: "Remote & Hybrid Jobs",
    heading: "Remote and hybrid jobs",
    opening: ["remote or hybrid opening", "remote or hybrid openings"],
    whoQuestion: (scope) => `Who is hiring for remote or hybrid work ${scope}?`,
    payQuestion: (scope) => `How much do remote and hybrid jobs ${scope} pay?`,
    rolesQuestion: (scope) => `What remote and hybrid jobs are open ${scope}?`,
  },
  "no-degree": {
    path: "/jobs/no-degree",
    matches: needsNoDegree,
    titleLead: "Jobs Without a Degree",
    heading: "Jobs without a degree",
    opening: [
      "opening with no degree required",
      "openings with no degree required",
    ],
    whoQuestion: (scope) => `Who is hiring without a degree ${scope}?`,
    payQuestion: (scope) => `How much do jobs without a degree ${scope} pay?`,
    rolesQuestion: (scope) => `What jobs ${scope} don't need a degree?`,
  },
  internships: {
    path: "/jobs/internships",
    matches: isInternship,
    titleLead: "Internships",
    heading: "Internships",
    opening: ["internship", "internships"],
    whoQuestion: (scope) => `Who offers internships ${scope}?`,
    payQuestion: (scope) => `How much do internships ${scope} pay?`,
    rolesQuestion: (scope) => `What internships are open ${scope}?`,
  },
};

const REGION_TITLE_PLACE = "Buffalo & WNY";
const REGION_SCOPE = "in Buffalo and Western New York";

/** Ends a sentence once, even after a name that ends in a period ("People Inc."). */
function sentence(text: string): string {
  return text.endsWith(".") ? text : `${text}.`;
}

function listOf(names: readonly string[]): string {
  if (names.length < 2) {
    return names.join("");
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** "Getzville, NY" when nearly every opening there says New York, as searchers type it. */
export function townPlaceName(
  label: string,
  jobs: readonly Pick<BuffaloNowJob, "location">[],
): string {
  return placeName(label, jobs);
}

/** Counts by key, most first, ties alphabetical. */
function ranked(
  values: readonly (string | null | undefined)[],
): [string, number][] {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (value) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort(
    (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
  );
}

function withCounts(entries: readonly [string, number][]): string {
  return listOf(
    entries.map(([name, n]) => `${name} (${n.toLocaleString("en-US")})`),
  );
}

interface Town {
  readonly slug: string;
  readonly label: string;
  readonly jobs: readonly BuffaloNowJob[];
}

function townsOf(jobs: readonly BuffaloNowJob[]): readonly Town[] {
  const towns = new Map<string, { label: string; jobs: BuffaloNowJob[] }>();
  for (const job of jobs) {
    if (!job.locationPath || !job.city) {
      continue;
    }
    const slug = lastPathSegment(job.locationPath);
    const town = towns.get(slug);
    if (town) {
      town.jobs.push(job);
    } else {
      towns.set(slug, { label: job.city, jobs: [job] });
    }
  }
  return [...towns.entries()]
    .map(([slug, town]) => ({ slug, ...town }))
    .sort(
      (left, right) =>
        right.jobs.length - left.jobs.length ||
        left.label.localeCompare(right.label),
    );
}

/** Town pages (`/jobs/location/<slug>`) search engines may list. */
function indexableTownSlugs(
  buffaloNow: BuffaloNowProjection,
): ReadonlySet<string> {
  return new Set(
    townsOf(buffaloNow.data.jobs)
      .filter((town) => town.jobs.length >= MIN_INDEXABLE_COLLECTION_JOBS)
      .map((town) => town.slug),
  );
}

export interface TownHub {
  readonly slug: string;
  readonly label: string;
  readonly count: number;
  readonly path: string;
}

/** Town pages (`/jobs/location/<slug>`) search engines may list, A to Z. */
export function listIndexableTownHubs(
  buffaloNow: BuffaloNowProjection,
): readonly TownHub[] {
  return townsOf(buffaloNow.data.jobs)
    .filter((town) => town.jobs.length >= MIN_INDEXABLE_COLLECTION_JOBS)
    .map((town) => ({
      slug: town.slug,
      label: town.label,
      count: town.jobs.length,
      path: `/jobs/location/${town.slug}`,
    }))
    .sort((left, right) => left.label.localeCompare(right.label));
}

/** Each employer's indexable page for one town, most openings first. */
export function listEmployerTownLinks(
  townSlug: string,
  buffaloNow: BuffaloNowProjection,
): readonly JobCollectionLink[] {
  const names = new Map(
    buffaloNow.data.jobs.map((job) => [
      lastPathSegment(job.employerPath),
      job.employer,
    ]),
  );
  return listEmployerLocationPages(buffaloNow)
    .filter((page) => page.location === townSlug && page.indexable)
    .sort(
      (left, right) =>
        right.count - left.count || left.employer.localeCompare(right.employer),
    )
    .flatMap((page) => {
      const name = names.get(page.employer);
      return name
        ? [
            link(
              employerLocationPath(page.employer, townSlug),
              name,
              page.count,
            ),
          ]
        : [];
    });
}

/**
 * What a projection's facet pages are built from, counted once per
 * projection: every town page asks for the same counts, and counting them
 * per page took a search on /jobs past a second.
 */
function perProjection<Value>(
  build: (buffaloNow: BuffaloNowProjection) => Value,
): (buffaloNow: BuffaloNowProjection) => Value {
  const built = new WeakMap<BuffaloNowProjection, Value>();
  return (buffaloNow) => {
    const kept = built.get(buffaloNow);
    if (kept !== undefined) {
      return kept;
    }
    const value = build(buffaloNow);
    built.set(buffaloNow, value);
    return value;
  };
}

export interface EmploymentTown {
  readonly slug: string;
  readonly label: string;
  readonly count: number;
  readonly path: string;
  readonly indexable: boolean;
}

/** Every town with a part-time opening; the indexable ones get a page in search. */
export const listPartTimeTowns = perProjection(function listPartTimeTowns(
  buffaloNow: BuffaloNowProjection,
): readonly EmploymentTown[] {
  return townsOf(buffaloNow.data.jobs.filter(isPartTime)).map((town) => ({
    slug: town.slug,
    label: town.label,
    count: town.jobs.length,
    path: `/jobs/part-time/${town.slug}`,
    indexable: town.jobs.length >= MIN_INDEXABLE_PART_TIME_TOWN_JOBS,
  }));
});

/** Every town with a full-time opening; the indexable ones get a page in search. */
export const listFullTimeTowns = perProjection(function listFullTimeTowns(
  buffaloNow: BuffaloNowProjection,
): readonly EmploymentTown[] {
  return townsOf(
    buffaloNow.data.jobs.filter(JOB_FACETS["full-time"].matches),
  ).map((town) => ({
    slug: town.slug,
    label: town.label,
    count: town.jobs.length,
    path: `/jobs/full-time/${town.slug}`,
    indexable: town.jobs.length >= MIN_INDEXABLE_EMPLOYMENT_TOWN_JOBS,
  }));
});

export interface JobFacetPage {
  readonly facet: JobFacet;
  /** Null for the Buffalo-wide page. */
  readonly town: { readonly slug: string; readonly label: string } | null;
  readonly path: string;
  /** "Amherst, NY", or "Buffalo & WNY" for the Buffalo-wide page. */
  readonly titlePlace: string;
  /** Reads after a noun: "in Amherst, NY". */
  readonly scope: string;
  /** Every current opening in the town, part-time or not; null Buffalo-wide. */
  readonly townTotal: number | null;
  readonly projection: JobCollectionProjection;
}

function link(href: string, label: string, count: number): JobCollectionLink {
  return { href, label, count };
}

function employerLinks(
  jobs: readonly BuffaloNowJob[],
  townSlug: string | null,
  buffaloNow: BuffaloNowProjection,
): readonly JobCollectionLink[] {
  const employerTownPages = new Set(
    townSlug
      ? listEmployerLocationPages(buffaloNow)
          .filter((page) => page.indexable && page.location === townSlug)
          .map((page) => page.employer)
      : [],
  );
  const byPath = new Map<string, { label: string; count: number }>();
  for (const job of jobs) {
    const current = byPath.get(job.employerPath);
    byPath.set(job.employerPath, {
      label: job.employer,
      count: (current?.count ?? 0) + 1,
    });
  }
  return [...byPath.entries()]
    .sort(
      (left, right) =>
        right[1].count - left[1].count ||
        left[1].label.localeCompare(right[1].label),
    )
    .slice(0, 8)
    .map(([path, { label, count }]) => {
      const employer = lastPathSegment(path);
      return link(
        townSlug && employerTownPages.has(employer)
          ? employerLocationPath(employer, townSlug)
          : path,
        label,
        count,
      );
    });
}

/** Openings per role page across the whole projection. */
const roleSizesOf = perProjection((buffaloNow) => {
  const roleSizes = new Map<string, number>();
  for (const job of buffaloNow.data.jobs) {
    if (job.occupation) {
      const path = rolePath(job.occupation.title);
      roleSizes.set(path, (roleSizes.get(path) ?? 0) + 1);
    }
  }
  return roleSizes;
});

function roleLinks(
  jobs: readonly BuffaloNowJob[],
  buffaloNow: BuffaloNowProjection,
): readonly JobCollectionLink[] {
  const roleSizes = roleSizesOf(buffaloNow);
  return ranked(jobs.map((job) => job.occupation?.title))
    .map(([title, count]) => link(rolePath(title), title, count))
    .filter(
      (role) => (roleSizes.get(role.href) ?? 0) >= MIN_INDEXABLE_ROLE_JOBS,
    )
    .slice(0, 8);
}

function townLinks(
  jobs: readonly BuffaloNowJob[],
  hrefFor: (town: Town) => string | null,
  limit = 12,
): readonly JobCollectionLink[] {
  return townsOf(jobs)
    .flatMap((town) => {
      const href = hrefFor(town);
      return href ? [link(href, town.label, town.jobs.length)] : [];
    })
    .slice(0, limit);
}

function projectionFor(
  buffaloNow: BuffaloNowProjection,
  slug: string,
  label: string,
  jobs: readonly BuffaloNowJob[],
  indexable: boolean,
  relatedGroups: readonly JobCollectionRelatedGroup[],
): JobCollectionProjection {
  return {
    contractVersion: "1.0.0",
    id: "public.jobs-collection",
    kind: "buffalo-now",
    version: "1.0.0",
    generatedAt: buffaloNow.generatedAt,
    scope: { kind: "public" },
    evidence: jobCollectionEvidence(buffaloNow, jobs),
    data: {
      asOf: buffaloNow.data.asOf,
      collection: {
        // The collection page shows employer and place counts for this kind,
        // which suit a facet; its slug never builds a URL here.
        kind: "sector",
        slug,
        label,
        indexable,
      },
      jobs,
      facts: jobCollectionFacts(jobs),
      relatedGroups,
    },
  };
}

/**
 * A Buffalo-wide facet page, or null when no current opening has the field.
 * Pages under the minimum still render, but stay out of search.
 */
export function getJobFacetPage(
  facet: RegionalJobFacet,
  buffaloNow: BuffaloNowProjection,
): JobFacetPage | null {
  const definition = JOB_FACETS[facet];
  const jobs = buffaloNow.data.jobs.filter(definition.matches);
  if (!jobs.length) {
    return null;
  }
  const towns = indexableTownSlugs(buffaloNow);
  const scheduleTowns = new Set(
    (facet === "part-time"
      ? listPartTimeTowns(buffaloNow)
      : facet === "full-time"
        ? listFullTimeTowns(buffaloNow)
        : []
    )
      .filter((town) => town.indexable)
      .map((town) => town.slug),
  );
  const bySchedule = facet === "part-time" || facet === "full-time";
  const groups: JobCollectionRelatedGroup[] = [
    {
      title: bySchedule ? `${definition.heading} by town` : "Towns",
      links: townLinks(
        jobs,
        (town) =>
          bySchedule
            ? scheduleTowns.has(town.slug)
              ? `${definition.path}/${town.slug}`
              : null
            : towns.has(town.slug)
              ? `/jobs/location/${town.slug}`
              : null,
        bySchedule ? 40 : 12,
      ),
    },
    { title: "Employers hiring", links: employerLinks(jobs, null, buffaloNow) },
    { title: "Roles", links: roleLinks(jobs, buffaloNow) },
  ];
  return {
    facet,
    town: null,
    path: definition.path,
    titlePlace: REGION_TITLE_PLACE,
    scope: REGION_SCOPE,
    townTotal: null,
    projection: projectionFor(
      buffaloNow,
      facet,
      definition.heading,
      jobs,
      jobs.length >= MIN_INDEXABLE_FACET_JOBS,
      groups.filter((group) => group.links.length > 0),
    ),
  };
}

/** One town's stated full-time or part-time openings. */
function getEmploymentTownPage(
  facet: "part-time" | "full-time",
  townSlug: string,
  buffaloNow: BuffaloNowProjection,
): JobFacetPage | null {
  const definition = JOB_FACETS[facet];
  const town = townsOf(buffaloNow.data.jobs.filter(definition.matches)).find(
    (candidate) => candidate.slug === townSlug,
  );
  if (!town) {
    return null;
  }
  const place = townPlaceName(town.label, town.jobs);
  const alternative = (
    facet === "part-time"
      ? listFullTimeTowns(buffaloNow)
      : listPartTimeTowns(buffaloNow)
  ).find((other) => other.slug === townSlug && other.indexable);
  const nearby = nearbyJobTownSlugs(town.slug);
  const otherTowns = (
    facet === "part-time"
      ? listPartTimeTowns(buffaloNow)
      : listFullTimeTowns(buffaloNow)
  )
    .filter(
      (other) =>
        other.indexable &&
        other.slug !== town.slug &&
        (!nearby.length || nearby.includes(other.slug)),
    )
    .slice(0, 8)
    .map((other) => link(other.path, other.label, other.count));
  const groups: JobCollectionRelatedGroup[] = [
    {
      title: `Employers hiring ${facet} in ${town.label}`,
      links: employerLinks(town.jobs, town.slug, buffaloNow),
    },
    { title: "Roles", links: roleLinks(town.jobs, buffaloNow) },
    {
      title: `Other job types in ${town.label}`,
      links: alternative
        ? [
            link(
              alternative.path,
              facet === "part-time" ? "Full-time jobs" : "Part-time jobs",
              alternative.count,
            ),
          ]
        : [],
    },
    {
      title: `${definition.heading} in ${nearby.length ? "nearby" : "other"} towns`,
      links: otherTowns,
    },
  ];
  return {
    facet,
    town: { slug: town.slug, label: town.label },
    path: `${definition.path}/${town.slug}`,
    titlePlace: place,
    scope: `in ${place}`,
    townTotal:
      townsOf(buffaloNow.data.jobs).find(
        (candidate) => candidate.slug === town.slug,
      )?.jobs.length ?? null,
    projection: projectionFor(
      buffaloNow,
      `${facet}-${town.slug}`,
      `${definition.heading} in ${town.label}`,
      town.jobs,
      town.jobs.length >= MIN_INDEXABLE_EMPLOYMENT_TOWN_JOBS,
      groups.filter((group) => group.links.length > 0),
    ),
  };
}

/** One town's part-time openings, including small pages kept out of search. */
export function getPartTimeTownPage(
  townSlug: string,
  buffaloNow: BuffaloNowProjection,
): JobFacetPage | null {
  return getEmploymentTownPage("part-time", townSlug, buffaloNow);
}

/** One town's full-time openings, including small pages kept out of search. */
export function getFullTimeTownPage(
  townSlug: string,
  buffaloNow: BuffaloNowProjection,
): JobFacetPage | null {
  return getEmploymentTownPage("full-time", townSlug, buffaloNow);
}

/** Every facet page search engines may list, for the sitemap and browse links. */
export const listIndexableJobFacetPages = perProjection(
  function listIndexableJobFacetPages(
    buffaloNow: BuffaloNowProjection,
  ): readonly JobFacetPage[] {
    const facets: readonly RegionalJobFacet[] = [
      "part-time",
      "full-time",
      "tech",
      "remote",
      "no-degree",
      "internships",
    ];
    return [
      ...facets.flatMap((facet) => {
        const page = getJobFacetPage(facet, buffaloNow);
        return page ? [page] : [];
      }),
      ...listFullTimeTowns(buffaloNow).flatMap((town) => {
        const page = getFullTimeTownPage(town.slug, buffaloNow);
        return page ? [page] : [];
      }),
      ...listPartTimeTowns(buffaloNow).flatMap((town) => {
        const page = getPartTimeTownPage(town.slug, buffaloNow);
        return page ? [page] : [];
      }),
    ].filter((page) => page.projection.data.collection.indexable);
  },
);

/**
 * "Part-Time Jobs in Amherst, NY: 9 openings", shortened until it fits a
 * search result: the count goes first, then the state.
 */
export function jobFacetTitle(page: JobFacetPage): string {
  const { titleLead } = JOB_FACETS[page.facet];
  const count = page.projection.data.jobs.length;
  const openings = counted(count, "opening");
  const shortPlace = page.titlePlace.replace(/, NY$/u, "");
  const candidates = [
    `${titleLead} in ${page.titlePlace}: ${openings}`,
    `${titleLead} in ${shortPlace}: ${openings}`,
    `${titleLead} in ${page.titlePlace}`,
    `${titleLead} in ${shortPlace}`,
  ];
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ??
    candidates.at(-1)!
  );
}

/**
 * A town page's title: "Jobs in Getzville, NY: 48 full-time openings" or
 * "Jobs in Amherst, NY: 40 openings, 9 part-time", the words town searches
 * use ("full-time jobs in getzville ny", "part time jobs west seneca"),
 * counted from each source's employment type and shortened until it fits a
 * search result.
 */
export function townJobsTitle(projection: JobCollectionProjection): string {
  const { collection, jobs, facts } = projection.data;
  const place = townPlaceName(collection.label, jobs);
  const n = jobs.length;
  const count = n.toLocaleString("en-US");
  const s = noun(n, "", "s");
  const candidates = [
    ...(n > 0 && facts.fullTime === n
      ? [`Jobs in ${place}: ${count} full-time opening${s}`]
      : n > 0 && facts.partTime === n
        ? [`Jobs in ${place}: ${count} part-time opening${s}`]
        : facts.partTime > 0
          ? [
              `Jobs in ${place}: ${count} opening${s}, ${facts.partTime.toLocaleString("en-US")} part-time`,
            ]
          : []),
    `Jobs in ${place}: ${count} opening${s}`,
    `Jobs in ${place}`,
  ];
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ??
    candidates.at(-1)!
  );
}

/** "Part-time jobs in Amherst, NY", for the page heading. */
export function jobFacetHeading(page: JobFacetPage): string {
  const place =
    page.town === null ? "Buffalo and Western New York" : page.titlePlace;
  return `${JOB_FACETS[page.facet].heading} in ${place}`;
}

/** Opening count, employer count and explicitly dated new postings. */
export function jobFacetSummary(page: JobFacetPage): string {
  return collectionSummary(page.projection);
}

/** A complete, short search snippet; never depends on truncating employer names. */
export function jobFacetDescription(page: JobFacetPage): string {
  const { jobs, facts } = page.projection.data;
  const definition = JOB_FACETS[page.facet];
  return `${counted(jobs.length, `current ${definition.opening[0]}`, `current ${definition.opening[1]}`)} in ${page.titlePlace} from ${counted(facts.employers, "employer")}. Compare employer-posted pay and apply at source.`;
}

/** How the facet is read, in words the page shows under its heading. */
export function jobFacetBasis(facet: JobFacet): string {
  switch (facet) {
    case "full-time":
      return "Listed when the employer's hiring system or the posting itself calls the role full-time.";
    case "part-time":
      return "Listed when the employer's hiring system or the posting itself calls the role part-time.";
    case "tech":
      return "Find software development, IT support and data jobs across industries. We group openings by the work involved, including tech roles at banks, hospitals and other employers.";
    case "remote":
      return "Listed when the posting, as read from its own words, describes the role as remote or hybrid. Hybrid roles still expect some days on site.";
    case "no-degree":
      return "Listed when the posting asks for at most a high school diploma or GED, or says no degree is needed, as read from each posting. Check the posting's requirements before you apply.";
    case "internships":
      return "Listed when the employer lists the role as an internship, or the posting, as read from its own words, is for an intern.";
  }
}

/**
 * The questions searchers ask about these openings, answered from them. The
 * page shows these exact words, and FAQ structured data repeats them.
 */
export function jobFacetAnswers(page: JobFacetPage): readonly HiringAnswer[] {
  const { jobs, facts } = page.projection.data;
  const definition = JOB_FACETS[page.facet];
  const scope = page.scope;
  const checked = facts.latestCheck
    ? ` Last checked ${formatBuffaloDate(facts.latestCheck)}.`
    : "";
  const top = ranked(jobs.map((job) => job.employer)).slice(0, 3);
  const answers: HiringAnswer[] = [
    {
      question: definition.whoQuestion(scope),
      answer: `${sentence(
        `${counted(
          jobs.length,
          `current ${definition.opening[0]}`,
          `current ${definition.opening[1]}`,
        )} from ${counted(facts.employers, "employer")}${
          top.length > 1
            ? `. The most are at ${withCounts(top)}`
            : top[0]
              ? `, all at ${top[0][0]}`
              : ""
        }`,
      )}${checked}`,
    },
  ];

  const pay = collectionPayAnswer(jobs);
  if (pay) {
    answers.push({ question: definition.payQuestion(scope), answer: pay });
  }

  const roles = ranked(jobs.map((job) => job.occupation?.title)).slice(0, 3);
  if (roles.length && (roles[0]?.[1] ?? 0) >= 2) {
    answers.push({
      question: definition.rolesQuestion(scope),
      answer: `The most common roles are ${withCounts(roles)}.`,
    });
  }

  if (
    (page.facet === "part-time" || page.facet === "full-time") &&
    page.town !== null &&
    page.townTotal
  ) {
    answers.push({
      question: `How many jobs ${scope} are ${page.facet}?`,
      answer: `${jobs.length.toLocaleString("en-US")} of the ${counted(page.townTotal, "current opening")} ${scope} ${jobs.length === 1 ? "is" : "are"} ${page.facet}, as each listing states.`,
    });
  }
  if (page.facet === "part-time" && page.town === null) {
    const towns = townsOf(jobs).slice(0, 3);
    if (towns.length > 1) {
      answers.push({
        question: "Which towns have the most part-time jobs?",
        answer: `${withCounts(towns.map((town) => [town.label, town.jobs.length]))}.`,
      });
    }
  }
  if (page.facet === "remote") {
    const remote = jobs.filter((job) => job.workMode === "remote");
    const hybrid = jobs.length - remote.length;
    const localRemote = remote.filter((job) => job.locationPath).length;
    answers.push({
      question: "Are these fully remote?",
      answer: `${counted(remote.length, "opening is", "openings are")} fully remote and ${counted(hybrid, "is", "are")} hybrid.${
        remote.length
          ? ` ${localRemote.toLocaleString("en-US")} of the fully remote openings name a Western New York location; the rest do not name a local town.`
          : ""
      }`,
    });
  }
  if (
    page.facet === "tech" ||
    page.facet === "internships" ||
    page.facet === "no-degree" ||
    page.facet === "remote"
  ) {
    const schedule = [
      [facts.fullTime, "full-time"],
      [facts.partTime, "part-time"],
    ] as const;
    const stated = schedule.filter(([n]) => n > 0);
    if (stated.length) {
      const other = jobs.length - facts.fullTime - facts.partTime;
      answers.push({
        question:
          page.facet === "internships"
            ? "Are the internships full-time or part-time?"
            : "Are these jobs full-time or part-time?",
        answer: `${listOf(stated.map(([n, label]) => `${n.toLocaleString("en-US")} ${label}`))}${
          other
            ? `; ${counted(other, "listing is", "listings are")} not labeled full-time or part-time`
            : ""
        }.`,
      });
    }
  }
  answers.push({
    question: "How do I apply?",
    answer: COLLECTION_APPLICATION_ANSWER,
  });
  return answers;
}
