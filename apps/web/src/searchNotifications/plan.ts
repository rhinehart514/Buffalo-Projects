import type { GoogleNotification } from "./notificationContract";
import { GOOGLE_DAILY_PUBLISH_LIMIT } from "./policy";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { eventPageDescriptors } from "@/events/pageDescriptors";
/**
 * Which public URLs to announce to search engines after a data refresh.
 *
 * Two published states of the site (jobs snapshot, job descriptions, events
 * artifact) are compared page by page, the way the sitemap and the job page
 * decide what is indexable. Google's Indexing API is only allowed for pages
 * carrying JobPosting structured data, so only those go to Google; IndexNow
 * (Bing, Yandex and others) takes every indexable page that changed.
 */
import { buildPublishedEventsSnapshot } from "@/events/pipeline";
import { searchIndexedEventIds } from "@/events/publicIndex";
import type { EventSourceRecord } from "@/events/schema";
import { mergeEmployerSpellings } from "@/jobs/employerSpellings";
import { jobDeadline } from "@/jobs/facts";
import { jobPostingStructuredData } from "@/jobs/jobPostingStructuredData";
import {
  employerName,
  jobPath,
  MIN_INDEXABLE_COLLECTION_JOBS,
} from "@/jobs/publicPresentation";
import type {
  PublishedJob,
  PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { JOBS_SNAPSHOT_SCHEMA_VERSION } from "@/jobs/schema";
import { eventPath } from "@/lib/pagePaths";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { jobKey } from "@/publicData/jobIds";
import { compileBuffaloNowProjection } from "@/queries/compileBuffaloNow";
import {
  type JobPagesState,
  listJobDetailPages,
  listJobListPages,
} from "@/queries/jobListPages";
import { todayIso } from "@/time/buffaloDate";

export interface PublishedSiteState {
  jobs: {
    generatedAt: string;
    /** Opted-out employers already removed, as parseJobsSnapshot does. */
    jobs: readonly PublishedJob[];
    /** Full posting text (markdown) by job id, from job-descriptions.json. */
    descriptions: ReadonlyMap<string, string>;
  };
  events: {
    generatedAt: string;
    records: readonly EventSourceRecord[];
    firstSeen?: FirstSeenEntries;
  } | null;
}

/** The empty site, for announcing every current page once. */
export const EMPTY_SITE_STATE: PublishedSiteState = {
  jobs: {
    generatedAt: new Date(0).toISOString(),
    jobs: [],
    descriptions: new Map(),
  },
  events: null,
};

export interface SearchNotificationPlan {
  google: {
    /** At most the publish limit: updates newest first, then deletions. */
    notifications: GoogleNotification[];
    /** Over the per-plan limit; delivery queues these so a later diff cannot lose them. */
    deferred: GoogleNotification[];
    /** Every current job page with JobPosting data, for the sent-log backlog. */
    eligible: GoogleNotification[];
    /** Every current indexable job page URL, with or without JobPosting. */
    indexable: string[];
  };
  /** Every changed IndexNow URL; delivery batches them without dropping the remainder. */
  indexNow: string[];
  counts: {
    googleEligibleBefore: number;
    googleEligibleAfter: number;
    indexableJobsBefore: number;
    indexableJobsAfter: number;
  };
}

interface JobPage {
  url: string;
  postedAt: string | null;
  /** The page's visible facts; a change means the page changed. */
  fingerprint: string;
  /** The JobPosting the page emits, or null when it emits none. */
  jobPosting: string | null;
}

/**
 * A published state as the site compiles it: one spelling per employer, read
 * at the time it was generated, which is when it was served. No page depends
 * on the coverage counts or source runs, so a state doesn't carry them.
 */
function pagesState(state: PublishedSiteState["jobs"]): JobPagesState {
  const now = new Date(state.generatedAt);
  const snapshot: PublishedJobsSnapshot = {
    schemaVersion: JOBS_SNAPSHOT_SCHEMA_VERSION,
    generatedAt: state.generatedAt,
    jobs: mergeEmployerSpellings(state.jobs),
    sourceRuns: [],
    coverage: {
      activePostingCount: 0,
      sourceReportedPostingCount: 0,
      checkedPostingCount: 0,
      retainedPostingCount: 0,
      sourceCount: 0,
      healthySourceCount: 0,
      retainedSourceCount: 0,
      failedSourceCount: 0,
    },
  };
  return {
    snapshot,
    now,
    projection: compileBuffaloNowProjection(
      snapshot,
      { today: todayIso(now), events: [] },
      state.generatedAt,
    ),
  };
}

/** Every opening's own page the sitemap lists for one state, by absolute URL. */
function indexableJobPages(
  pages: JobPagesState,
  descriptions: ReadonlyMap<string, string>,
  siteUrl: string,
): Map<string, JobPage> {
  const textOf = (job: PublishedJob) =>
    job.id ? (descriptions.get(job.id) ?? null) : null;
  return new Map(
    listJobDetailPages(pages, (job) => textOf(job) !== null).map((job) => {
      const url = `${siteUrl}${jobPath(job)}`;
      const description = textOf(job);
      const posting = jobPostingStructuredData(job, url, description, null);
      return [
        url,
        {
          url,
          postedAt: job.postedAt,
          jobPosting: posting ? JSON.stringify(posting) : null,
          fingerprint: JSON.stringify([
            job.title,
            employerName(job),
            job.location.display ?? job.location.original,
            job.compensation?.original ?? null,
            job.employmentType,
            job.workMode,
            job.postedAt,
            jobDeadline(job),
            description,
          ]),
        },
      ];
    }),
  );
}

/**
 * Every job list page the sitemap lists, with its members. A state has no
 * history, so an employer or field page counts only while it is at the
 * minimum; one the site holds through a dip is announced when it crosses.
 */
function jobListPages(
  pages: JobPagesState,
  siteUrl: string,
): Map<string, string> {
  return new Map(
    listJobListPages(
      pages,
      (_kind, _slug, openings) => openings >= MIN_INDEXABLE_COLLECTION_JOBS,
    ).map(({ path, jobs }) => [
      `${siteUrl}${path}`,
      JSON.stringify(jobs.map((job) => `${jobKey(job)} ${job.title}`).sort()),
    ]),
  );
}

function eventPages(
  state: PublishedSiteState["events"],
  siteUrl: string,
): Map<string, string> {
  if (!state) {
    return new Map();
  }
  const today = todayIso(new Date(state.generatedAt));
  const snapshot = buildPublishedEventsSnapshot(state.records, {
    generatedAt: state.generatedAt,
    today,
  });
  const indexed = searchIndexedEventIds(snapshot.events, today);
  const factsFor = (event: (typeof snapshot.events)[number]) => {
    const {
      checkedAt: _checkedAt,
      sourceCheckedAt: _sourceCheckedAt,
      ...facts
    } = event;
    return facts;
  };
  const facts = new Map(
    snapshot.events
      .filter((event) => indexed.has(event.id))
      .map((event) => [
        `${siteUrl}${eventPath(event.id)}`,
        JSON.stringify(factsFor(event)),
      ]),
  );
  const inventory = JSON.stringify(
    snapshot.events
      .map(factsFor)
      .sort((left, right) => left.id.localeCompare(right.id)),
  );
  for (const page of eventPageDescriptors({
    events: snapshot.events,
    records: state.records,
    today,
    firstSeen: state.firstSeen ?? {},
  })) {
    const url = `${siteUrl}${page.path}`;
    if (!facts.has(url)) {
      facts.set(url, inventory);
    }
  }
  return facts;
}

function changedUrls(
  before: ReadonlyMap<string, string>,
  after: ReadonlyMap<string, string>,
): string[] {
  const urls = [...after]
    .filter(([url, fingerprint]) => before.get(url) !== fingerprint)
    .map(([url]) => url);
  return [...urls, ...[...before.keys()].filter((url) => !after.has(url))];
}

function newestFirst(left: GoogleNotification, right: GoogleNotification) {
  return (
    (right.postedAt ?? "").localeCompare(left.postedAt ?? "") ||
    left.url.localeCompare(right.url)
  );
}

export function planSearchNotifications(
  before: PublishedSiteState,
  after: PublishedSiteState,
  options: { googleLimit?: number; siteUrl?: string } = {},
): SearchNotificationPlan {
  const siteUrl = options.siteUrl ?? PUBLIC_SITE_URL;
  const googleLimit = options.googleLimit ?? GOOGLE_DAILY_PUBLISH_LIMIT;
  const pagesBefore = pagesState(before.jobs);
  const pagesAfter = pagesState(after.jobs);
  const jobsBefore = indexableJobPages(
    pagesBefore,
    before.jobs.descriptions,
    siteUrl,
  );
  const jobsAfter = indexableJobPages(
    pagesAfter,
    after.jobs.descriptions,
    siteUrl,
  );

  const added: GoogleNotification[] = [];
  const changed: GoogleNotification[] = [];
  for (const page of jobsAfter.values()) {
    if (page.jobPosting === null) {
      continue;
    }
    const previous = jobsBefore.get(page.url)?.jobPosting ?? null;
    if (previous === page.jobPosting) {
      continue;
    }
    (previous === null ? added : changed).push({
      url: page.url,
      type: "URL_UPDATED",
      reason: previous === null ? "new" : "changed",
      postedAt: page.postedAt,
    });
  }
  // An indexable page without a JobPosting is not one Google allows this API
  // for; IndexNow and the sitemap cover it.
  const stillListed = new Set(
    after.jobs.jobs.map((job) => `${siteUrl}${jobPath(job)}`),
  );
  const deleted: GoogleNotification[] = [...jobsBefore.values()]
    .filter((page) => page.jobPosting !== null && !jobsAfter.has(page.url))
    .map((page) => ({
      url: page.url,
      type: "URL_DELETED",
      reason: stillListed.has(page.url) ? "no-longer-indexable" : "gone",
      postedAt: page.postedAt,
    }));

  const google = [
    ...added.sort(newestFirst),
    ...changed.sort(newestFirst),
    ...deleted.sort(newestFirst),
  ];

  const jobUrls = changedUrls(
    new Map([...jobsBefore].map(([url, page]) => [url, page.fingerprint])),
    new Map([...jobsAfter].map(([url, page]) => [url, page.fingerprint])),
  );
  const collectionUrls = changedUrls(
    jobListPages(pagesBefore, siteUrl),
    jobListPages(pagesAfter, siteUrl),
  );
  const eventUrls = changedUrls(
    eventPages(before.events, siteUrl),
    eventPages(after.events, siteUrl),
  );
  const hubs = [
    ...(jobUrls.length > 0 ? [`${siteUrl}/jobs`] : []),
    ...(eventUrls.length > 0 ? [`${siteUrl}/events`] : []),
  ];

  return {
    google: {
      notifications: google.slice(0, Math.max(0, googleLimit)),
      deferred: google.slice(Math.max(0, googleLimit)),
      eligible: [...jobsAfter.values()]
        .filter((page) => page.jobPosting !== null)
        .map((page) => ({
          url: page.url,
          type: "URL_UPDATED",
          reason: "backlog",
          postedAt: page.postedAt,
        })),
      indexable: [...jobsAfter.keys()],
    },
    indexNow: [
      ...new Set([...hubs, ...jobUrls, ...collectionUrls, ...eventUrls]),
    ],
    counts: {
      googleEligibleBefore: [...jobsBefore.values()].filter(
        (page) => page.jobPosting !== null,
      ).length,
      googleEligibleAfter: [...jobsAfter.values()].filter(
        (page) => page.jobPosting !== null,
      ).length,
      indexableJobsBefore: jobsBefore.size,
      indexableJobsAfter: jobsAfter.size,
    },
  };
}
