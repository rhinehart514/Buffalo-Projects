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
  "/organizations",
  "/projects",
  "/tuesdays",

  // Work
  "/data/jobs",
  "/jobs",
  "/jobs/apprenticeships",
  "/jobs/internships",
  "/jobs/no-degree",
  "/jobs/pay",
  "/reports/buffalo-jobs",

  // Trades a person can train for here: who is hiring, what they post, what the
  // state counts and where to learn it, each on one page.
  "/jobs/role/registered-nurses",
  "/jobs/role/licensed-practical-and-licensed-vocational-nurses",
  "/jobs/role/nursing-assistants",
  "/jobs/role/phlebotomists",
  "/jobs/role/medical-assistants",
  "/jobs/role/dental-assistants",
  "/jobs/role/surgical-technologists",
  "/jobs/role/radiologic-technologists-and-technicians",
  "/jobs/role/respiratory-therapists",
  "/jobs/role/pharmacy-technicians",
  "/jobs/role/medical-equipment-preparers",
  "/jobs/role/emergency-medical-technicians",
  "/jobs/role/welders-cutters-solderers-and-brazers",
  "/jobs/role/machinists",
  "/jobs/role/electricians",
  "/jobs/role/heating-air-conditioning-and-refrigeration-mechanics-and-installers",
  "/jobs/role/plumbers-pipefitters-and-steamfitters",
  "/jobs/role/carpenters",
  "/jobs/role/industrial-machinery-mechanics",
  "/jobs/role/automotive-service-technicians-and-mechanics",
  "/jobs/role/heavy-and-tractor-trailer-truck-drivers",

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

  // Employers based or long rooted here with enough open at once to say what
  // kinds of work they hire for, what they post for each and how fast postings
  // close. Their own careers sites list openings one at a time.
  "/organizations/aspire-of-wny",
  "/organizations/brooks-tlc-hospital-system",
  "/organizations/buffalo-biodiesel",
  "/organizations/catholic-health",
  "/organizations/d-youville-university",
  "/organizations/delaware-north-patina-group",
  "/organizations/dent-neurologic-institute",
  "/organizations/erie-2-boces",
  "/organizations/graham-corporation",
  "/organizations/kaleida-health",
  "/organizations/lactalis-usa-buffalo-plant",
  "/organizations/m-and-t-bank",
  "/organizations/rich-products",
  "/organizations/seneca-buffalo-creek-casino-seneca-gaming-corporation",
  "/organizations/tcc-health",
  "/organizations/tops-friendly-markets",
  "/organizations/university-at-buffalo",
  "/organizations/wegmans-food-markets",
  "/organizations/west-herr-automotive-group",

  // Venues with months of dates ahead and a record of what already played.
  "/organizations/buffalo-and-erie-county-public-library",
  "/organizations/buffalo-history-museum",
  "/organizations/buffalo-iron-works",
  "/organizations/buffalo-philharmonic-orchestra",
  "/organizations/buffalo-riverworks",
  "/organizations/d-youville-kavinoky-theatre",
  "/organizations/explore-and-more-children-s-museum",
  "/organizations/irish-classical-theatre-company",
  "/organizations/kleinhans-music-hall",
  "/organizations/riviera-theatre",
  "/organizations/shea-s-performing-arts-center",
  "/organizations/sportsmen-s-tavern",
  "/organizations/town-ballroom",
  "/organizations/wny-book-arts-center",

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
