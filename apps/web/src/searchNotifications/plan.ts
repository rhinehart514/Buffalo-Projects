import type { GoogleNotification } from "./notificationContract";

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
import { eventPath, searchIndexedEventIds } from "@/events/publicIndex";
import type { EventSourceRecord } from "@/events/schema";
import { jobDeadline } from "@/jobs/facts";
import { jobPostingStructuredData } from "@/jobs/jobPostingStructuredData";
import {
  buildJobCollections,
  employerName,
  hasIndexableJobPage,
  isIndexableCollection,
  jobPath,
  jobSlug,
  publicCityName,
} from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { isPublicJobActive } from "@/jobs/read";
import { todayIso } from "@/time/buffaloDate";

export const SEARCH_SITE_URL = "https://buffaloprojects.com";

/** Google's default Indexing API publish quota per day. */
export const GOOGLE_DAILY_PUBLISH_LIMIT = 200;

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
    /** Over the limit. The next diff will not repeat them; --backfill can. */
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
 * Every job page the sitemap lists for one state, keyed by absolute URL.
 * Public reads are evaluated at the state's own generation time, which is
 * when that state was served.
 */
export function indexableJobPages(
  state: PublishedSiteState["jobs"],
  siteUrl = SEARCH_SITE_URL,
): Map<string, JobPage> {
  const pages = new Map<string, JobPage>();
  for (const job of state.jobs) {
    if (
      !isPublicJobActive(job, state.generatedAt) ||
      !hasIndexableJobPage(job, state.descriptions)
    ) {
      continue;
    }
    const url = `${siteUrl}${jobPath(job)}`;
    if (pages.has(url)) {
      continue;
    }
    const description = job.id
      ? (state.descriptions.get(job.id) ?? null)
      : null;
    const posting = jobPostingStructuredData(job, url, description, null);
    pages.set(url, {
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
    });
  }
  return pages;
}

/** Employer, city and sector pages with enough openings, with their members. */
function collectionPages(
  state: PublishedSiteState["jobs"],
  siteUrl: string,
): Map<string, string> {
  const publicJobs = state.jobs.filter((job) =>
    isPublicJobActive(job, state.generatedAt),
  );
  const groups = [
    ["employer", buildJobCollections(publicJobs, employerName)],
    ["location", buildJobCollections(publicJobs, publicCityName)],
    ["sector", buildJobCollections(publicJobs, (job) => job.sector)],
  ] as const;
  const pages = new Map<string, string>();
  for (const [kind, collections] of groups) {
    for (const collection of collections.filter(isIndexableCollection)) {
      pages.set(
        `${siteUrl}/jobs/${kind}/${collection.slug}`,
        JSON.stringify(collection.jobs.map(jobSlug).sort()),
      );
    }
  }
  return pages;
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
        `${siteUrl}${eventPath(event)}`,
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

/** URLs present on one side only, or whose fingerprint differs. */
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
  const siteUrl = options.siteUrl ?? SEARCH_SITE_URL;
  const googleLimit = options.googleLimit ?? GOOGLE_DAILY_PUBLISH_LIMIT;
  const jobsBefore = indexableJobPages(before.jobs, siteUrl);
  const jobsAfter = indexableJobPages(after.jobs, siteUrl);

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
  // A page that still exists and is indexable without a JobPosting is not a
  // job page Google allows this API for; IndexNow and the sitemap cover it.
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
    collectionPages(before.jobs, siteUrl),
    collectionPages(after.jobs, siteUrl),
  );
  const eventUrls = changedUrls(
    eventPages(before.events, siteUrl),
    eventPages(after.events, siteUrl),
  );
  const hubs = [
    ...(jobUrls.length > 0
      ? [`${siteUrl}/jobs`, `${siteUrl}/new-this-week`]
      : []),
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
