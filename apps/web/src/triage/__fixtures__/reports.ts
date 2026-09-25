import type { EventsRefreshReport, JobsRefreshReport } from "../reports";

/**
 * Failure shapes from docs/typed-ingestion/build-log.md, with the reason
 * strings the collectors produce for them.
 */
export const JOBS_REPORT: JobsRefreshReport = {
  generatedAt: "2026-09-23T15:28:16.115Z",
  validationErrors: [],
  sourceRuns: [
    {
      // Entry 1: one listing applies through a host outside the allowlist.
      sourceId: "43north-jobs-43north-org-jobs",
      organization: "43North",
      collector: "consider",
      status: "retained",
      lastSuccessfulAt: "2026-09-14T16:58:51.999Z",
      observed: 309,
      published: 297,
      previous: 297,
      reason:
        "incomplete board scan: source=310, accepting=310, collected=309, policyRejected=0 — Collector refused URL outside the approved host policy: https://careers.endeavor.org/jobs/head-of-growth-partnerships",
    },
    {
      // Entry 2: page 2 reported total 0, so the loop stopped after 40.
      sourceId: "m-and-t-bank-mtb-wd5-myworkdayjobs-com-mtb",
      organization: "M&T Bank",
      collector: "workday",
      status: "partial",
      lastSuccessfulAt: "2026-09-22T15:35:33.000Z",
      observed: 40,
      published: 40,
      previous: 40,
      reason: "Workday listing stopped at 40 of 810 jobs (page or job bound)",
    },
    {
      // Entry 6: the board API ignores `page`, so the loop never ended.
      sourceId: "wgrz-tegna-boards-greenhouse-io-tegna",
      organization: "WGRZ/TEGNA",
      collector: "greenhouse",
      status: "failed",
      lastSuccessfulAt: null,
      observed: 0,
      published: 0,
      previous: 0,
      reason: "Collector request timed out after 45000ms",
    },
    {
      sourceId: "keybank-keybank-wd5-myworkdayjobs-com",
      organization: "KeyBank",
      collector: "workday",
      status: "healthy",
      lastSuccessfulAt: "2026-09-23T15:28:16.115Z",
      observed: 45,
      published: 45,
      previous: 8,
      reason: null,
    },
    {
      sourceId: "moog-moog-wd5-myworkdayjobs-com",
      organization: "Moog",
      collector: "workday",
      status: "not-run",
      lastSuccessfulAt: null,
      observed: 0,
      published: 0,
      previous: 0,
      reason: null,
    },
  ],
};

export const EVENTS_REPORT: EventsRefreshReport = {
  generatedAt: "2026-09-25T13:55:17.842Z",
  feedRuns: [
    {
      feedId: "erie-county-business-hub",
      organization: "Erie County Business Hub",
      status: "skipped",
      observed: 0,
      published: 0,
      rejected: [],
      reason: "TYPESAFE_API_KEY is not set",
    },
    {
      feedId: "luma-techbuffalo",
      organization: "TechBuffalo",
      status: "healthy",
      observed: 1,
      published: 1,
      rejected: [],
      reason: null,
    },
  ],
};

const WORKDAY_429 = [
  [
    "keybank-www-key-com-about-careers-html",
    "KeyBank",
    152,
    2,
    "Collector request failed with HTTP 429; Collector request failed with HTTP 429",
  ],
  [
    "m-and-t-bank-www-mtb-com-careers",
    "M&T Bank",
    272,
    16,
    "Collector request failed with HTTP 429; Collector request failed with HTTP 429",
  ],
  [
    "moog-www-moog-com-content-sites-global-en-careers-html",
    "Moog",
    192,
    188,
    "Collector request failed with HTTP 429; Collector request failed with HTTP 429; Collector request failed with HTTP 429",
  ],
  [
    "roswell-park-comprehensive-cancer-center-roswellpark-wd5-myworkdayjobs-com-externalcareers",
    "Roswell Park Comprehensive Cancer Center",
    141,
    132,
    "Collector request failed with HTTP 429; Collector request failed with HTTP 429; Collector request failed with HTTP 429",
  ],
] as const;

/**
 * The Sept 25 local refresh: four Workday sources on wd5 read at once, each
 * doing sequential detail fetches, and every one was throttled.
 */
export const WORKDAY_429_REPORT: JobsRefreshReport = {
  generatedAt: "2026-09-25T15:13:27.608Z",
  validationErrors: [],
  sourceRuns: WORKDAY_429.map(
    ([sourceId, organization, observed, published, reason]) => ({
      sourceId,
      organization,
      collector: "workday-cxs",
      status: "retained" as const,
      lastSuccessfulAt: "2026-09-23T15:28:16.115Z",
      observed,
      published,
      previous: published,
      reason,
    }),
  ),
};
