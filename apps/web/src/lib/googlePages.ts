/**
 * The pages we ask Google to list, by hand and by name.
 *
 * In December 2026 the site offered Google 8,700 pages, most of them one
 * employer's posting or one organizer's event copied onto our address. On
 * December 23 Google stopped listing all but the home page. So a page is out
 * unless it is here, and it earns a place by telling a person something its
 * sources don't: many of them compared, counted over time, or chosen.
 *
 * Everything else stays open to people, agents and other search engines:
 * proxy.ts asks only Googlebot to leave it out, and app/sitemap.ts lists only
 * these. A new page is never added by data arriving. Add it here, in review.
 */
const GOOGLE_PAGES: ReadonlySet<string> = new Set([
  "/",
  "/about",
  "/developers",
  "/employers",
  "/legal/privacy",
  "/legal/terms",
  "/methodology/jobs-and-events",
  "/organizations",
  "/projects",
  "/support",
  "/tuesdays",

  // Work
  "/data/jobs",
  "/jobs",
  "/jobs/internships",
  "/jobs/no-degree",
  "/jobs/pay",
  "/reports/buffalo-jobs",

  // Money and places to sell
  "/funding",
  "/places-to-sell",

  // What's on. A holiday's page asks to be left out until it has events.
  "/weekend",
  "/events",
  "/events/holidays",
  "/events/holidays/christmas",
  "/events/holidays/dyngus-day",
  "/events/holidays/easter",
  "/events/holidays/free-holiday-events",
  "/events/holidays/hanukkah",
  "/events/holidays/holiday-lights",
  "/events/holidays/holiday-markets",
  "/events/holidays/kwanzaa",
  "/events/holidays/mlk-day",
  "/events/holidays/new-years-eve",
  "/events/holidays/noon-years-eve",
  "/events/holidays/nutcracker-and-holiday-shows",
  "/events/holidays/santa-and-kids",
  "/events/holidays/st-patricks-day",
  "/events/holidays/thanksgiving",
  "/events/holidays/tree-lightings",
  "/events/holidays/valentines-day",

  // Guides
  "/guides/learn-ai-buffalo",
]);

/** One a month, written from our own count of the region's postings. */
const MONTHLY_JOBS_REPORT = /^\/reports\/buffalo-jobs\/\d{4}-\d{2}$/u;

/** More than this is a sign pages are being made, not chosen. */
export const MOST_GOOGLE_PAGES = 120;

export function isGooglePage(path: string): boolean {
  return GOOGLE_PAGES.has(path) || MONTHLY_JOBS_REPORT.test(path);
}

export function listedGooglePages(): readonly string[] {
  return [...GOOGLE_PAGES];
}

/** Files, APIs and embeds set their own rule; this one is for pages. */
const NOT_A_PAGE = /^\/(?:api|embed|go|mcp)(?:\/|$)|\.[a-z\d]+$/u;

/** The X-Robots-Tag for an address, or null when it needs none. */
export function googleRobotsTag(path: string): string | null {
  const page = path.length > 1 ? path.replace(/\/+$/u, "") : path;
  return NOT_A_PAGE.test(page) || isGooglePage(page)
    ? null
    : "googlebot: noindex";
}
