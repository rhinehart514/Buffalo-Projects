import type { Metadata } from "next";

import { matchesJobsQuery, readJobsQuery } from "../_lib/jobsQuery";
import styles from "../Jobs.module.css";

import { JobList, listOrder } from "./JobCollectionPage";
import { JOB_SHOWS } from "./jobShows";
import { LinkFold } from "./LinkFold";

import { SaveSearchButton } from "@/alerts/SaveSearchButton";
import { Link } from "@/components/common/Link";
import {
  IndexAnswers,
  type IndexFilter,
  IndexLinks,
  IndexNote,
  IndexPage,
} from "@/components/patterns/IndexPage";
import { type CountFigures, RollingCount } from "@/components/ui/RollingNumber";
import { LookedForBeacon } from "@/demand/LookedForBeacon";
import { isJobsShow, type JobsShow, readPage } from "@/jobs/jobsAddress";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { JobsSinceYouLooked } from "@/jobs/SinceYouLooked";
import { counted } from "@/lib/counted";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  JOBS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { jobsQuestions, mapFaqPage } from "@/map/mapQuestions";
import { jobKey } from "@/publicData/jobIds";
import {
  type BuffaloNowJob,
  readBuffaloNowProjection,
} from "@/queries/buffaloNow";
import { listJobBrowseLinks } from "@/queries/jobCollections";
import {
  jobFacetHeading,
  listIndexableJobFacetPages,
} from "@/queries/jobFacets";
import { selectNewThisWeek } from "@/queries/newThisWeek";
import { searchableFields } from "@/search/jobs/jobSearchService";

/** A search saved from Jobs watches jobs. */
const JOB_LAYER = ["job"] as const;

const TITLE = "Buffalo NY Jobs & WNY Careers | Buffalo Projects";
const DESCRIPTION =
  "Find jobs in Buffalo, NY and Western New York. Explore openings by employer, location, and field, then apply directly through the original job listing.";

/** /jobs's metadata; the searched twin adds noindex. */
export const jobsMetadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/jobs` },
  openGraph: {
    images: [SITE_SHARE_IMAGE],
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/jobs`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [SITE_SHARE_IMAGE.url],
  },
  robots: { index: true, follow: true },
});

/** The live index behind this page, for Google Dataset Search. */
const DATASET = {
  "@type": "Dataset",
  "@id": `${SITE_URL}/jobs#dataset`,
  name: "Buffalo and Western New York job openings",
  description:
    "Current job openings in Buffalo and Western New York, collected from employer career pages, public agencies, and local boards and checked against each source. Every record names its employer, location, pay when published, dates, and the credited source to apply at.",
  url: `${SITE_URL}/jobs`,
  keywords: ["Buffalo jobs", "Western New York jobs", "job openings"],
  license: JOBS_DATA_LICENSE_URL,
  isAccessibleForFree: true,
  spatialCoverage: WESTERN_NEW_YORK,
  dateModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
  creator: BUFFALO_PROJECTS_ORGANIZATION,
  measurementTechnique: `${SITE_URL}/methodology/jobs-and-events`,
  distribution: {
    "@type": "DataDownload",
    encodingFormat: "application/json",
    contentUrl: `${SITE_URL}/api/jobs`,
  },
};

const MAX_QUERY = 120;

export function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function jobsHref(query: string, show: JobsShow | null): string {
  const params = new URLSearchParams();
  if (query) {
    params.set("q", query);
  }
  if (show) {
    params.set("show", show);
  }
  const search = params.toString();
  return search ? `/jobs?${search}` : "/jobs";
}

/** What the bar says about a list of openings, counted one way for it and
 * for every chip that would show it. */
export interface JobListCounts {
  readonly open: number;
  readonly newThisWeek: number;
  readonly employers: number;
  /** The share that posts pay, in whole percent; null for an empty list. */
  readonly postPay: number | null;
}

export function countJobList(
  jobs: readonly BuffaloNowJob[],
  firstSeen: ReadonlyMap<string, number>,
): JobListCounts {
  return {
    open: jobs.length,
    newThisWeek: jobs.filter((job) => firstSeen.has(job.id)).length,
    employers: new Set(jobs.map((job) => job.employer)).size,
    postPay: jobs.length
      ? Math.round((jobs.filter((job) => job.pay).length / jobs.length) * 100)
      : null,
  };
}

/** A list's counts by the memory each bar figure rolls under. */
function barFigures(counts: JobListCounts): CountFigures {
  const share: CountFigures =
    counts.postPay === null ? [] : [["jobs-post-pay", counts.postPay]];
  return [
    ["jobs-new-week", counts.newThisWeek],
    ["jobs-employers", counts.employers],
    ...share,
  ];
}

/**
 * Every current opening in Buffalo and WNY, title first, as an Index list.
 * Search and the chips live in the address, so a narrowed list is a link.
 * The same openings on the map are one link away, at /map?layers=job.
 */
export type JobsAddress = Readonly<
  Record<string, string | string[] | undefined>
>;

export async function JobsIndex({ params }: { params: JobsAddress }) {
  const query = first(params["q"]).trim().slice(0, MAX_QUERY);
  const asksFor = first(params["show"]);
  const show = isJobsShow(asksFor) ? asksFor : null;
  const page = readPage(first(params["page"]));
  const [projection, snapshot] = await Promise.all([
    readBuffaloNowProjection(),
    readJobsSnapshot(),
  ]);
  const allJobs = projection.data.jobs;
  // "full time $25/hr" is a job type and a least pay, not three words.
  const asked = readJobsQuery(query);
  // Typed words look where search looks everywhere else.
  const fields = new Map(
    asked.words.length
      ? snapshot.jobs.map((job) => [jobKey(job), searchableFields(job, true)])
      : [],
  );
  const found = allJobs.filter((job) =>
    matchesJobsQuery(job, asked, fields.get(job.id) ?? []),
  );
  // First seen in the last seven days, not counting a board's first read.
  const update = selectNewThisWeek(projection);
  const firstSeen = new Map(
    update.jobs.map((job) => [job.id, Date.parse(job.firstSeenAt)]),
  );
  const shows: readonly (readonly [
    JobsShow,
    string,
    (job: BuffaloNowJob) => boolean,
  ])[] = [
    ["new", "New this week", (job) => firstSeen.has(job.id)],
    ...JOB_SHOWS,
  ];
  const predicate = shows.find(([key]) => key === show)?.[2];
  const jobs = (predicate ? found.filter(predicate) : [...found]).sort(
    listOrder,
  );
  // When each opening in this list that is new this week was first seen, so
  // a returning reader's browser can count what came since they looked.
  const newInList = jobs.flatMap((job) => {
    const at = firstSeen.get(job.id);
    return at === undefined ? [] : [at];
  });
  const counts = countJobList(jobs, firstSeen);
  const checked = projection.data.jobsEvidence.checkedAt;

  // Each chip carries the bar as its list would read, counted the same way,
  // so pressing one moves every number at once, not only Open.
  const chip = (
    href: string,
    label: string,
    list: readonly BuffaloNowJob[],
  ) => {
    const figures = countJobList(list, firstSeen);
    return { href, label, count: figures.open, figures: barFigures(figures) };
  };
  const filters: IndexFilter[] = [
    chip(jobsHref(query, null), "All", found),
    // A chip that would list nothing is left out, unless it is the one on.
    ...shows
      .map(([key, label, matches]) => ({
        key,
        ...chip(jobsHref(query, key), label, found.filter(matches)),
      }))
      .filter((filter) => filter.count > 0 || filter.key === show)
      .map(({ key, ...filter }) => ({ ...filter, tag: key })),
  ];

  const questions = jobsQuestions(projection);
  const facets = listIndexableJobFacetPages(projection).map((facet) => ({
    href: facet.path,
    label: jobFacetHeading(facet),
    inTown: facet.town !== null,
  }));
  // Every field, town, employer and role page, each group folded closed.
  const collections = listJobBrowseLinks(projection);
  const under = (prefix: string) =>
    collections.filter(({ href }) => href.startsWith(prefix));
  const browse = [
    { title: "Jobs by field", links: under("/jobs/sector/") },
    {
      title: "Jobs by town",
      links: [
        ...under("/jobs/location/"),
        ...facets.filter(({ inTown }) => inTown),
      ],
    },
    { title: "Jobs by employer", links: under("/jobs/employer/") },
    { title: "Jobs by role", links: under("/jobs/role/") },
  ];
  const kinds = [
    { href: "/jobs/pay", label: "Pay by role" },
    ...facets.filter(({ inTown }) => !inTown),
  ];

  const itemList = {
    "@type": "ItemList",
    "@id": `${SITE_URL}/jobs#list`,
    url: `${SITE_URL}/jobs`,
    name: TITLE,
    description: DESCRIPTION,
    numberOfItems: allJobs.length,
    itemListElement: allJobs.slice(0, 50).map((job, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: job.title,
      url: `${SITE_URL}${job.detailPath}`,
    })),
  };
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [itemList, DATASET, mapFaqPage(questions, `${SITE_URL}/jobs`)],
  };

  // Counted today from the list shown; the share is left out of an empty list.
  const figures = [
    {
      value: <RollingCount value={counts.open} memory="jobs-open" listen />,
      label: "Open",
    },
    {
      value: <RollingCount value={counts.newThisWeek} memory="jobs-new-week" />,
      label: "New this week",
    },
    ...(counts.postPay === null
      ? []
      : [
          {
            value: (
              <RollingCount
                value={counts.postPay}
                memory="jobs-post-pay"
                suffix="%"
              />
            ),
            label: "Show pay",
          },
        ]),
  ];

  const summary = query
    ? `${counted(jobs.length, "open job")} matching your search, each linked to where it was posted.`
    : "Who’s hiring in Buffalo and WNY, each job linked to where it was posted.";
  // An empty list has no one to credit, so it gets no stamp.
  const stamp =
    counts.employers === 0
      ? null
      : {
          from:
            counts.employers === 1 ? (
              "1 employer’s postings"
            ) : (
              <>
                <RollingCount
                  value={counts.employers}
                  memory="jobs-employers"
                />{" "}
                employers’ postings
              </>
            ),
          checkedAt: checked ?? null,
          ask: true,
        };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      {query ? (
        <LookedForBeacon kind="job" query={query} results={found.length} />
      ) : null}
      <IndexPage
        crumbs={[{ label: "Buffalo Projects", href: "/" }]}
        title={query ? `Jobs for “${query}”` : "Jobs"}
        figures={figures}
        summary={summary}
        stamp={stamp}
        actions={
          <>
            {query ? <Link href={jobsHref("", show)}>All jobs</Link> : null}
            <Link
              href={`/map?layers=job${query ? `&q=${encodeURIComponent(query)}` : ""}`}
            >
              Map
            </Link>
            {query ? null : <Link href="/employers">Post a job</Link>}
          </>
        }
        filters={filters}
        filtersLabel="Show"
        currentFilter={jobsHref(query, show)}
        more={
          <>
            <section
              aria-label="Browse Buffalo jobs"
              className={styles["browse"]}
            >
              <IndexLinks title="Browse Buffalo jobs" links={kinds} />
              {browse.map((group) => (
                <LinkFold key={group.title} {...group} />
              ))}
            </section>
            <IndexAnswers title="Questions" answers={questions} />
            <IndexNote>
              You apply with the employer, never here. Check there that the job
              is still open.
            </IndexNote>
          </>
        }
      >
        <div className={styles["list"]}>
          {query ? (
            <div>
              <SaveSearchButton worded query={query} layers={JOB_LAYER} />
            </div>
          ) : null}
          <JobsSinceYouLooked
            firstSeen={newInList}
            windowStart={Date.parse(update.since)}
          />
          <section aria-label="Current openings" className={styles["openings"]}>
            {jobs.length ? (
              <JobList
                jobs={jobs}
                label="Jobs"
                path={jobsHref(query, show)}
                page={page}
                firstSeen={firstSeen}
              />
            ) : (
              <div className={styles["empty"]} role="status">
                <h2>
                  {query
                    ? `No openings match “${query}”`
                    : "No openings match this filter"}
                </h2>
                <p>Try a shorter word, or see every opening.</p>
                <Link href="/jobs">See every opening</Link>
              </div>
            )}
          </section>
        </div>
      </IndexPage>
    </>
  );
}
