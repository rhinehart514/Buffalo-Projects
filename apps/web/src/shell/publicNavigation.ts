import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { JOBS_EDITIONS_PATH } from "@/reports/jobsEditionPaths";
import { MAP_PATH } from "@/search/view";

export type ShellPlaceKey =
  | "jobs"
  | "events"
  | "organizations"
  | "funding"
  | "places-to-sell"
  | "map"
  | "projects";

export interface ShellPlace {
  readonly key: ShellPlaceKey;
  readonly href: string;
  readonly label: string;
}

const JOBS: ShellPlace = { key: "jobs", href: "/jobs", label: "Jobs" };
const EVENTS: ShellPlace = { key: "events", href: "/events", label: "Events" };
const ORGANIZATIONS: ShellPlace = {
  key: "organizations",
  href: "/organizations",
  label: "Organizations",
};
// Never a bare "Projects": on a site called Buffalo Projects it reads as a
// list of Buffalo's projects. Signed out it is where one starts; signed in,
// Projects leads them (`yourPlaces`).
const PROJECTS: ShellPlace = {
  key: "projects",
  href: PROJECTS_PATH,
  label: "Start a project",
};
const FUNDING: ShellPlace = {
  key: "funding",
  href: "/funding",
  label: "Funding",
};
const PLACES_TO_SELL: ShellPlace = {
  key: "places-to-sell",
  href: "/places-to-sell",
  label: "Places to sell",
};
const MAP: ShellPlace = { key: "map", href: MAP_PATH, label: "Map" };
/**
 * The one list of places, in ⌘K and the footer, so a page
 * reached from a shared link offers the same ways on. What you are making
 * leads it (`yourPlaces` signed in) and what you saved ends it.
 */
export function shellPlaces(): ShellPlace[] {
  return [PROJECTS, JOBS, EVENTS, FUNDING, PLACES_TO_SELL, ORGANIZATIONS, MAP];
}

/** A place that is the signed-in person's own. */
export interface YourPlace {
  readonly key: "projects" | "start" | "agents" | "saved";
  readonly href: string;
  readonly label: string;
}

/** What you saved, what is new for it, and where you applied. */
export const SAVED_PATH = "/saved";

export const SAVED: YourPlace = {
  key: "saved",
  href: SAVED_PATH,
  label: "Saved",
};

/**
 * Signed in, what you are making leads the list. With no project yet that is
 * Start a project; from the first, Projects and Agents (who works on them).
 * Saved ends the list for everyone. What needs you and the sources are on Projects.
 * Settings stay in the account menu.
 */
export function yourPlaces(projects: number): readonly YourPlace[] {
  if (projects === 0) {
    return [{ key: "start", href: PROJECTS_PATH, label: "Start a project" }];
  }
  return [
    { key: "projects", href: PROJECTS_PATH, label: "Projects" },
    { key: "agents", href: "/agents", label: "Agents" },
  ];
}

// ── What each page is ──────────────────────────────────────────────────

/** A list the site's search bar can search. */
type SearchedList = "jobs" | "events" | "organizations" | "funding" | "map";

interface SitePage {
  /** Its addresses, the pages below each included. */
  readonly under: readonly string[];
  /** The place that holds it. */
  readonly place?: ShellPlaceKey | "agents" | "saved";
  /**
   * Whose screen it is, when it isn't everyone's: "always" is only ever the
   * signed-in person's; "signedIn" is theirs once they are in, and says what
   * the place is to a visitor (and a crawler) until then.
   */
  readonly yours?: "always" | "signedIn";
  /** What the site's search bar searches from it; null shows no bar. */
  readonly search: SearchedList | null;
  /**
   * The list itself filters as you type in a field of its own, so the bar
   * would be a second box searching the same thing. Its records keep the bar.
   */
  readonly ownField?: true;
}

/** Any page not named below: everyone's, in no place, searching jobs. */
const OTHER_PAGE: SitePage = { under: [], search: "jobs" };

/**
 * Every page that isn't an ordinary public one, said once. The box, the
 * phone bar, the search bar and the footer all read this. There is no builder
 * directory: a builder shows up inline, as one of the people on a project.
 */
const SITE_PAGES: readonly SitePage[] = [
  { under: ["/jobs"], place: "jobs", search: "jobs" },
  { under: ["/events", "/weekend"], place: "events", search: "events" },
  {
    under: ["/organizations"],
    place: "organizations",
    search: "organizations",
    ownField: true,
  },
  { under: ["/funding"], place: "funding", search: "funding", ownField: true },
  { under: ["/places-to-sell"], place: "places-to-sell", search: null },
  { under: [MAP_PATH], place: "map", search: "map" },
  {
    under: [PROJECTS_PATH],
    place: "projects",
    yours: "signedIn",
    search: null,
  },
  { under: [SAVED_PATH], place: "saved", yours: "signedIn", search: null },
  { under: ["/b"], place: "projects", yours: "always", search: null },
  { under: ["/agents"], place: "agents", yours: "always", search: null },
  { under: ["/app", "/admin"], yours: "always", search: null },
  {
    under: [
      "/signin",
      "/github-complete",
      "/claude-complete",
      "/linkedin-complete",
      "/oauth",
      "/cli",
    ],
    search: null,
  },
];

/** Whether `pathname` is the page at `root` or one below it. */
export function isUnder(root: string, pathname: string): boolean {
  return pathname === root || pathname.startsWith(`${root}/`);
}

function sitePage(pathname: string): SitePage {
  return (
    SITE_PAGES.find((page) =>
      page.under.some((root) => isUnder(root, pathname)),
    ) ?? OTHER_PAGE
  );
}

/** Whether this place holds the page at `pathname`, its detail pages included. */
export function isPlaceCurrent(
  place: ShellPlace | YourPlace,
  pathname: string,
): boolean {
  const key = place.key === "start" ? "projects" : place.key;
  return sitePage(pathname).place === key;
}

/**
 * Whether the page ends with the site's footer. The footer is for finding
 * Buffalo, not for work, so your own screens go without it.
 */
export function hasSiteFooter(pathname: string, signedIn: boolean): boolean {
  const { yours } = sitePage(pathname);
  return yours !== "always" && !(yours === "signedIn" && signedIn);
}

/** A named column of the footer. */
export interface FooterGroup {
  readonly name: string;
  readonly links: readonly { readonly href: string; readonly label: string }[];
}

/**
 * The footer in ⌘K's words: what you do here, what is in Buffalo,
 * and who we are. Every sitemap page needs an inbound link, or search engines
 * treat it as an orphan and leave it unindexed; for several of these the
 * footer is the only one.
 */
export const PUBLIC_FOOTER_GROUPS = [
  {
    name: "Build",
    links: [
      { href: PROJECTS_PATH, label: "Start a project" },
      { href: "/employers", label: "Post a job" },
      { href: "/events/host", label: "Host an event" },
      { href: WEEKLY_COHORT_NIGHT.path, label: "Tuesday nights" },
      { href: "/guides/learn-ai-buffalo", label: "Learn AI in Buffalo" },
      { href: "/developers", label: "Developers and agents" },
    ],
  },
  {
    name: "Buffalo",
    links: [
      { href: "/jobs", label: "Jobs" },
      { href: "/jobs/apprenticeships", label: "Apprenticeships" },
      { href: "/events", label: "Events" },
      { href: "/weekend", label: "This weekend" },
      { href: "/organizations", label: "Organizations" },
      { href: "/funding", label: "Funding" },
      { href: "/places-to-sell", label: "Places to sell" },
      { href: MAP_PATH, label: "Map" },
      { href: "/guides/buffalo-jobs", label: "Jobs guide" },
      { href: "/data/address", label: "Look up an address" },
      { href: "/data/jobs", label: "Jobs data" },
      { href: JOBS_EDITIONS_PATH, label: "Jobs report" },
      { href: "/reports", label: "Reports" },
    ],
  },
  {
    name: "About",
    links: [
      { href: "/about", label: "About" },
      { href: "/changelog", label: "What’s new" },
      { href: "/methodology/jobs-and-events", label: "Methodology" },
      { href: "/support", label: "Support" },
      { href: "/legal/privacy", label: "Privacy" },
      { href: "/legal/terms", label: "Terms" },
      { href: "/legal/credits", label: "Photo credits" },
    ],
  },
] as const satisfies readonly FooterGroup[];

/** Every footer link, in order. */
export const PUBLIC_FOOTER_LINKS = PUBLIC_FOOTER_GROUPS.flatMap(
  (group): FooterGroup["links"] => group.links,
);

// The Map has no footer (it fills the window), so its results end with the
// pages a visitor or a crawler otherwise reaches only from deeper pages.
const MAP_SITE_HREFS = new Set<string>([
  "/organizations",
  "/about",
  "/guides/buffalo-jobs",
  "/guides/learn-ai-buffalo",
  JOBS_EDITIONS_PATH,
  "/methodology/jobs-and-events",
  "/legal/privacy",
  "/legal/terms",
  "/legal/credits",
]);

export const MAP_SITE_LINKS = PUBLIC_FOOTER_LINKS.filter((link) =>
  MAP_SITE_HREFS.has(link.href),
);

// ── The search bar ─────────────────────────────────────────────────────

/** Each place's count beside its name, with the window it counts. */
export interface ShellCount {
  readonly count: number;
  /** "open", "this week": read with the number, never left implied. */
  readonly window: string;
}
export type ShellCounts = Partial<Record<ShellPlaceKey, ShellCount>>;

/**
 * The filters a list keeps when it is searched again: jobs' `show`, events'
 * `when` and `only`, funding's `show` and its answers. Searching another
 * list starts clean.
 */
export const KEPT_FILTERS = [
  "show",
  "when",
  "only",
  "where",
  "age",
  "team",
  "raised",
  "does",
  "mwbe",
] as const;

/** Where the bar at the foot of a page sends what is typed into it. */
export interface SiteSearch {
  /** The list that answers `?q=`. */
  readonly action: string;
  /** What it searches, with a live count when the shell has one. */
  readonly placeholder: string;
  /** Its accessible name: what a search here finds. */
  readonly label: string;
}

function counted(noun: string, count: ShellCount | undefined): string {
  return count && count.count > 0
    ? `Search ${count.count.toLocaleString("en-US")} ${noun}`
    : `Search ${noun}`;
}

/** Each list by its own address (`?q=`), as the search bar and ⌘K both ask it. */
export const SITE_SEARCHES: Record<
  SearchedList,
  Pick<SiteSearch, "action" | "label"> & { readonly noun: string }
> = {
  jobs: { action: "/jobs", noun: "jobs", label: "Search Buffalo jobs" },
  events: { action: "/events", noun: "events", label: "Search Buffalo events" },
  organizations: {
    action: "/organizations",
    noun: "organizations",
    label: "Search Buffalo organizations",
  },
  funding: {
    action: "/funding",
    noun: "funding",
    label: "Search funding for builders",
  },
  map: {
    action: MAP_PATH,
    noun: "the map",
    label: "Search the map of Buffalo",
  },
};

/**
 * The one search on the site searches the noun you are on: jobs on /jobs,
 * events on /events (the week narrows to what matches), organizations on
 * /organizations, money on /funding, the map on /map, and jobs anywhere
 * else. Null where no bar shows, including the lists that already search in
 * a field of their own.
 */
export function siteSearchFor(
  pathname: string,
  counts: ShellCounts = {},
): SiteSearch | null {
  const page = sitePage(pathname);
  if (!page.search || (page.ownField && page.under.includes(pathname))) {
    return null;
  }
  const { noun, ...search } = SITE_SEARCHES[page.search];
  return {
    ...search,
    placeholder: counted(
      noun,
      page.search === "jobs" ? counts.jobs : undefined,
    ),
  };
}
