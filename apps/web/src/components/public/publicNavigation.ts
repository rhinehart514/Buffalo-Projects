import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { MAP_PATH } from "@/map/view";
import { JOBS_EDITIONS_PATH } from "@/reports/jobsEditionPaths";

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
  readonly key: "week" | "projects" | "start" | "sources" | "agents" | "saved";
  readonly href: string;
  readonly label: string;
}

export const WEEK_PATH = "/week";
/** What you saved: the jobs and events you kept, on the map. */
export const SAVED_PATH = `${MAP_PATH}?saved=1`;

const WEEK: YourPlace = { key: "week", href: WEEK_PATH, label: "Your week" };
const SAVED: YourPlace = { key: "saved", href: SAVED_PATH, label: "Saved" };

/**
 * Signed in, your own places lead the sidebar (12/14). With no project yet
 * they are Your week, Saved and Start a project: nothing about building
 * until something is being built. From the first project: Your week,
 * Projects, Sources (what each project's charts check), Agents (who works on
 * your projects), then Saved. Settings stay in the account menu.
 */
export function yourPlaces(projects: number): readonly YourPlace[] {
  if (projects === 0) {
    return [
      WEEK,
      SAVED,
      { key: "start", href: PROJECTS_PATH, label: "Start a project" },
    ];
  }
  return [
    WEEK,
    { key: "projects", href: PROJECTS_PATH, label: "Projects" },
    { key: "sources", href: "/sources", label: "Sources" },
    { key: "agents", href: "/agents", label: "Agents" },
    SAVED,
  ];
}

/** Whether your place holds the page at `pathname`. */
export function isYourPlaceCurrent(
  place: YourPlace,
  pathname: string,
): boolean {
  if (place.key === "week") {
    return /^\/week(?:\/|$)/u.test(pathname);
  }
  if (place.key === "sources") {
    return /^\/sources(?:\/|$)/u.test(pathname);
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
  jobs: (pathname) => /^\/(?:jobs|new-this-week)(?:\/|$)/u.test(pathname),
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

// Every sitemap page needs an inbound link, or search engines treat it as an
// orphan and leave it unindexed. These links are the only path to several.
export const PUBLIC_FOOTER_LINKS = [
  { href: "/organizations", label: "Organizations" },
  { href: "/funding", label: "Funding" },
  { href: WEEKLY_COHORT_NIGHT.path, label: "Tuesday nights" },
  { href: "/events", label: "Buffalo calendar" },
  { href: "/events?when=weekend", label: "This weekend in Buffalo" },
  { href: "/events/topic/tech", label: "Tech & AI events" },
  { href: "/jobs", label: "Buffalo jobs" },
  { href: "/new-this-week", label: "New this week" },
  { href: MAP_PATH, label: "Map of jobs and events" },
  { href: "/guides/buffalo-jobs", label: "Buffalo jobs guide" },
  { href: "/guides/learn-ai-buffalo", label: "Buffalo AI guide" },
  { href: "/guides/ai-events-buffalo", label: "AI events guide" },
  { href: "/guides/wny-ai-resources", label: "WNY AI resources" },
  { href: "/data/jobs", label: "Jobs data" },
  { href: JOBS_EDITIONS_PATH, label: "Jobs report" },
  { href: "/reports", label: "Reports" },
  { href: "/chatgpt", label: "Use in ChatGPT" },
  { href: "/developers", label: "For developers and agents" },
  { href: "/methodology/jobs-and-events", label: "Methodology" },
  { href: "/about", label: "About" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/credits", label: "Photo credits" },
  { href: "/support", label: "Support" },
] as const;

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
// Sources and Agents are signed-in places like Projects.
const NO_SITE_SEARCH =
  /^\/(?:admin|app|signin|github-complete|claude-complete|linkedin-complete|oauth|cli|sources|agents)(?:\/|$)/u;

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
