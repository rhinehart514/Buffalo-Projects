import type { Metadata } from "next";

import styles from "../Jobs.module.css";

import { JobList, newestFirst } from "./JobCollectionPage";

import { Link } from "@/components/common/Link";
import {
  IndexAnswers,
  type IndexFilter,
  IndexLinks,
  IndexNote,
  IndexPage,
} from "@/components/patterns/IndexPage";
import type { JobsShow } from "@/jobs/jobsAddress";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { JobsSinceYouLooked } from "@/jobs/SinceYouLooked";
import { counted } from "@/lib/counted";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  JOBS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { jobsQuestions, mapFaqPage } from "@/map/mapQuestions";
import {
  type BuffaloNowJob,
  getBuffaloNowProjection,
} from "@/queries/buffaloNow";
import { listJobBrowseLinks } from "@/queries/jobCollections";
import {
  JOB_FACETS,
  jobFacetHeading,
  listIndexableJobFacetPages,
} from "@/queries/jobFacets";
import { selectNewThisWeek } from "@/queries/newThisWeek";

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

// The chips narrow the list in the address (?show=), the same filters as the
// /jobs/* pages they mirror, in a chip's word rather than the page's heading.
// "With pay" is the one a seeker asks for most.
const SHOWS = [
  ["full-time", "Full-time", JOB_FACETS["full-time"].matches],
  ["part-time", "Part-time", JOB_FACETS["part-time"].matches],
  ["remote", "Remote", JOB_FACETS.remote.matches],
  ["no-degree", "No degree", JOB_FACETS["no-degree"].matches],
  ["internships", "Internships", JOB_FACETS.internships.matches],
  ["pay", "With pay", (job: BuffaloNowJob) => Boolean(job.pay)],
] as const satisfies readonly (readonly [
  JobsShow,
  string,
  (job: BuffaloNowJob) => boolean,
])[];
type Show = (typeof SHOWS)[number][0];

// Full rows carry pay, the source check and Apply; past them each opening is
// a plain link, so the page stays small enough for search engines to read.
const FULL_ROWS = 60;
const MORE_LINKS = 140;
const MAX_QUERY = 120;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function readShow(value: string): Show | null {
  return SHOWS.find(([key]) => key === value)?.[0] ?? null;
}

function jobsHref(query: string, show: Show | null): string {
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

/** Every word must appear in the title, employer, place or role. */
function matchesQuery(job: BuffaloNowJob, words: readonly string[]): boolean {
  if (!words.length) {
    return true;
  }
  const text =
    `${job.title} ${job.employer} ${job.city ?? ""} ${job.location ?? ""} ${job.occupation?.title ?? ""}`.toLocaleLowerCase();
  return words.every((word) => text.includes(word));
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
  await ensureOrganizationRecord();
  const query = first(params["q"]).trim().slice(0, MAX_QUERY);
  const show = readShow(first(params["show"]));
  const projection = getBuffaloNowProjection();
  const allJobs = projection.data.jobs;
  const words = query.toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  const found = allJobs.filter((job) => matchesQuery(job, words));
  const predicate = SHOWS.find(([key]) => key === show)?.[2];
  // Fresh postings first, newest first; ones up over 180 days go last.
  const jobs = (predicate ? found.filter(predicate) : found)
    .slice()
    .sort(
      (left, right) =>
        Number(Boolean(left.alwaysHiring)) -
          Number(Boolean(right.alwaysHiring)) || newestFirst(left, right),
    );
  const employers = new Set(jobs.map((job) => job.employer)).size;
  const withPay = jobs.filter((job) => job.pay).length;
  // The same week /new-this-week lists: first seen in the last seven days,
  // not counting a board's first read.
  const update = selectNewThisWeek(projection);
  const firstSeen = new Map(
    update.jobs.map((job) => [job.id, Date.parse(job.firstSeenAt)]),
  );
  // When each opening in this list that is new this week was first seen, so
  // a returning reader's browser can count what came since they looked.
  const newInList = jobs.flatMap((job) => {
    const at = firstSeen.get(job.id);
    return at === undefined ? [] : [at];
  });
  const newThisWeek = newInList.length;
  const checked = projection.data.jobsEvidence.checkedAt;

  const filters: IndexFilter[] = [
    { href: jobsHref(query, null), label: "All", count: found.length },
    // A chip that would list nothing is left out, unless it is the one on.
    ...SHOWS.map(([key, label, matches]) => ({
      key,
      href: jobsHref(query, key),
      label,
      count: found.filter(matches).length,
    }))
      .filter((chip) => chip.count > 0 || chip.key === show)
      .map(({ href, label, count }) => ({ href, label, count })),
  ];

  const questions = jobsQuestions(projection);
  const browseLinks = [
    { href: "/new-this-week", label: "New jobs this week" },
    { href: "/jobs/pay", label: "Pay by role" },
    ...listIndexableJobFacetPages(projection).map((page) => ({
      href: page.path,
      label: jobFacetHeading(page),
    })),
    ...listJobBrowseLinks(projection),
  ];

  const narrower = listIndexableJobFacetPages(projection)
    .filter((page) => page.town === null)
    .map((page) => ({
      href: page.path,
      label: jobFacetHeading(page),
      count: page.projection.data.jobs.length,
    }));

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
    { value: jobs.length.toLocaleString("en-US"), label: "Open" },
    { value: newThisWeek.toLocaleString("en-US"), label: "New this week" },
    ...(jobs.length
      ? [
          {
            value: `${Math.round((withPay / jobs.length) * 100)}%`,
            label: "Post pay",
          },
        ]
      : []),
  ];

  const summary = query
    ? `${counted(jobs.length, "open job")} matching your search, each linked to where it was posted.`
    : "Who’s hiring in Buffalo and WNY, each job linked to where it was posted.";
  // An empty list has no one to credit, so it gets no stamp.
  const stamp =
    employers === 0
      ? null
      : {
          from:
            employers === 1
              ? "1 employer’s postings"
              : `${employers.toLocaleString("en-US")} employers’ postings`,
          checkedAt: checked ?? null,
          ask: true,
        };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <IndexPage
        crumbs={[{ label: "Buffalo Projects", href: "/" }]}
        title={query ? `Jobs matching “${query}”` : "Jobs"}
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
          </>
        }
        filters={filters}
        filtersLabel="Show"
        currentFilter={jobsHref(query, show)}
        more={
          <>
            <IndexLinks
              title="Browse Buffalo jobs by field, town, employer and role"
              links={browseLinks}
            />
            <IndexAnswers title="Questions" answers={questions} />
            <IndexNote>
              Applications go to the credited listing source. Check the current
              requirements and availability there.
            </IndexNote>
          </>
        }
      >
        <div className={styles["list"]}>
          <JobsSinceYouLooked
            firstSeen={newInList}
            windowStart={Date.parse(update.since)}
          />
          <section aria-label="Current openings" className={styles["openings"]}>
            {jobs.length ? (
              <JobList
                jobs={jobs}
                label="Jobs"
                fullRows={FULL_ROWS}
                moreLinks={MORE_LINKS}
                narrower={[{ title: "Narrower lists", links: narrower }]}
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
