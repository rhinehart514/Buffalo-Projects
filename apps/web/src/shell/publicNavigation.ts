import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { JOBS_EDITIONS_PATH } from "@/reports/jobsEditionPaths";
import { MAP_PATH } from "@/search/view";

export const PROJECTS_PATH = "/projects";

// Where a builder works: Your projects, each project's room and the old
// /builders door, which lands on Your projects. There is no builder
// directory: a builder shows up inline, as one of the people on a project.
const PROJECT_PATH = /^\/(?:projects|b|builders)(?:\/|$)/u;

export type ShellPlaceKey =
  | "jobs"
  | "events"
  | "organizations"
  | "funding"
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
// list of Buffalo's projects (12/14). Signed out it is where one starts;
// signed in, Projects leads the sidebar (`yourPlaces`).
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
/**
 * The places every public page shows, in the sidebar, the top bar and the
 * phone menu, so a page reached from a shared link offers the same ways on.
 * A signed-in builder's own page and settings are in the avatar menu, not
 * here. Reports live in the footer (12/10); /reports stays.
 */
export function shellPlaces(): ShellPlace[] {
  return [JOBS, EVENTS, PROJECTS, ORGANIZATIONS, FUNDING];
}

/** A place that is the signed-in person's own, above Buffalo's places. */
export interface YourPlace {
  readonly key: "projects" | "start" | "agents" | "saved";
  readonly href: string;
  readonly label: string;
}

/** What you saved, what is new for it, and where you applied (12/21). */
export const SAVED_PATH = "/saved";

const SAVED: YourPlace = { key: "saved", href: SAVED_PATH, label: "Saved" };

/**
 * Signed in, your own places lead the sidebar (12/14). With no project yet
 * they are Start a project and Saved; from the first, Projects, Agents (who
 * works on your projects) and Saved. What needs you and the sources are on
 * Projects (12/21). Settings stay in the account menu.
 */
export function yourPlaces(projects: number): readonly YourPlace[] {
  if (projects === 0) {
    return [
      { key: "start", href: PROJECTS_PATH, label: "Start a project" },
      SAVED,
    ];
  }
  return [
    { key: "projects", href: PROJECTS_PATH, label: "Projects" },
    { key: "agents", href: "/agents", label: "Agents" },
    SAVED,
  ];
}

/** Whether the page at `pathname` is Saved. */
export function isSavedPage(pathname: string): boolean {
  return /^\/saved(?:\/|$)/u.test(pathname);
}

/** Whether your place holds the page at `pathname`. */
export function isYourPlaceCurrent(
  place: YourPlace,
  pathname: string,
): boolean {
  if (place.key === "saved") {
    return isSavedPage(pathname);
  }
  if (place.key === "agents") {
    return /^\/agents(?:\/|$)/u.test(pathname);
  }
  return (
    (place.key === "projects" || place.key === "start") &&
    PROJECT_PATH.test(pathname)
  );
}

const SHELL_CURRENT: Record<ShellPlaceKey, (pathname: string) => boolean> = {
  jobs: (pathname) => /^\/jobs(?:\/|$)/u.test(pathname),
  events: (pathname) => /^\/(?:events|tonight)(?:\/|$)/u.test(pathname),
  organizations: (pathname) => /^\/organizations(?:\/|$)/u.test(pathname),
  funding: (pathname) => /^\/funding(?:\/|$)/u.test(pathname),
  projects: (pathname) => PROJECT_PATH.test(pathname),
};

/** Whether this place holds the page at `pathname`, its detail pages included. */
export function isShellPlaceCurrent(
  place: ShellPlace,
  pathname: string,
): boolean {
  return SHELL_CURRENT[place.key](pathname);
}

// Art-directed pages that keep the one top bar instead of the sidebar. None
// today: Tuesday nights joined the sidebar like every page (12/15).
const OWN_CHROME: readonly RegExp[] = [];

/** Whether the page at `pathname` keeps the top bar instead of the sidebar. */
export function keepsOwnChrome(pathname: string): boolean {
  return OWN_CHROME.some((page) => page.test(pathname));
}

/** A named column of the footer. */
export interface FooterGroup {
  readonly name: string;
  readonly links: readonly { readonly href: string; readonly label: string }[];
}

/**
 * The footer in the sidebar's words: what you do here, what is in Buffalo,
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
      { href: "/events", label: "Events" },
      { href: "/organizations", label: "Organizations" },
      { href: "/funding", label: "Funding" },
      { href: MAP_PATH, label: "Map" },
      { href: "/guides/buffalo-jobs", label: "Jobs guide" },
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
  /** Fields sent beside `q`, such as the map's layer. */
  readonly hidden: Readonly<Record<string, string>>;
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

// Signed-in and sign-in screens carry no search: nothing on them is a list.
// Agents is a signed-in place like Projects; Saved is a list of its own.
const NO_SITE_SEARCH =
  /^\/(?:admin|app|signin|github-complete|claude-complete|linkedin-complete|oauth|cli|saved|agents)(?:\/|$)/u;

// Lists that filter as you type in a field of their own: the bar would be a
// second box searching the same thing, so it steps aside there. Their
// records keep the bar, and it lands on the list with `?q=`.
const OWN_SEARCH = new Set(["/organizations", "/funding"]);

/**
 * The one search on the site searches the noun you are on: jobs on /jobs,
 * events on /events (the week narrows to what matches), organizations on
 * /organizations, money on /funding, the map on /map, and jobs anywhere
 * else. Null where no bar shows,
 * including the lists that already search in a field of their own.
 */
export function siteSearchFor(
  pathname: string,
  counts: ShellCounts = {},
): SiteSearch | null {
  if (
    NO_SITE_SEARCH.test(pathname) ||
    PROJECT_PATH.test(pathname) ||
    OWN_SEARCH.has(pathname)
  ) {
    return null;
  }
  if (SHELL_CURRENT.events(pathname)) {
    return {
      action: "/events",
      hidden: {},
      placeholder: "Search events",
      label: "Search Buffalo events",
    };
  }
  if (SHELL_CURRENT.organizations(pathname)) {
    return {
      action: "/organizations",
      hidden: {},
      placeholder: "Search organizations",
      label: "Search Buffalo organizations",
    };
  }
  if (SHELL_CURRENT.funding(pathname)) {
    return {
      action: "/funding",
      hidden: {},
      placeholder: "Search funding",
      label: "Search funding for builders",
    };
  }
  if (pathname === MAP_PATH || pathname.startsWith(`${MAP_PATH}/`)) {
    return {
      action: MAP_PATH,
      hidden: {},
      placeholder: "Search the map",
      label: "Search the map of Buffalo",
    };
  }
  return {
    action: "/jobs",
    hidden: {},
    placeholder: counted("jobs", counts.jobs),
    label: "Search Buffalo jobs",
  };
}
