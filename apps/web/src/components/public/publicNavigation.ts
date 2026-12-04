import { isAsksPath } from "@/components/public/asksIndex";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { JOBS_EDITIONS_PATH } from "@/reports/jobsEditionPaths";

export const BUILDERS_PATH = "/builders";

// Where a builder reads, joins or starts: the directory (with its asks view),
// a builder's page, asks, and the two ways in.
const BUILDER_PATH = /^\/(?:builders|b|grid|beta)(?:\/|$)/u;

export type ShellPlaceKey =
  | "jobs"
  | "events"
  | "organizations"
  | "builders"
  | "reports"
  | "projects"
  | "team"
  | "sources"
  | "settings";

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
const BUILDERS: ShellPlace = {
  key: "builders",
  href: BUILDERS_PATH,
  label: "Builders",
};
const REPORTS: ShellPlace = {
  key: "reports",
  href: "/reports",
  label: "Reports",
};

/**
 * The places every public page shows, in the sidebar, the top bar, the phone
 * menu and the command palette, so a page reached from a shared link offers
 * the same ways on. Builders, which holds the asks, shows only while builder
 * pages are public (PUBLIC_PROFILES_OPEN); closed, it would open on nothing.
 */
export function shellPlaces({ builders }: { builders: boolean }): ShellPlace[] {
  return [
    JOBS,
    EVENTS,
    ORGANIZATIONS,
    ...(builders ? [BUILDERS] : []),
    REPORTS,
  ];
}

/** A signed-in builder's own places, under "Yours" at the foot of the list. */
export const YOUR_PLACES: readonly ShellPlace[] = [
  { key: "projects", href: "/app", label: "Projects" },
  { key: "team", href: "/app/team", label: "Team" },
  { key: "sources", href: "/app/sources", label: "Sources" },
  { key: "settings", href: "/app/settings", label: "Settings" },
];

const YOUR_OTHER_PLACE = /^\/app\/(?:team|sources|import|settings)(?:\/|$)/u;

const SHELL_CURRENT: Record<ShellPlaceKey, (pathname: string) => boolean> = {
  jobs: (pathname) => /^\/(?:jobs|new-this-week)(?:\/|$)/u.test(pathname),
  events: (pathname) => /^\/(?:events|tonight)(?:\/|$)/u.test(pathname),
  organizations: (pathname) => /^\/organizations(?:\/|$)/u.test(pathname),
  builders: (pathname) => BUILDER_PATH.test(pathname) || isAsksPath(pathname),
  reports: (pathname) => /^\/(?:reports|data)(?:\/|$)/u.test(pathname),
  projects: (pathname) =>
    /^\/app(?:\/|$)/u.test(pathname) && !YOUR_OTHER_PLACE.test(pathname),
  team: (pathname) => /^\/app\/team(?:\/|$)/u.test(pathname),
  sources: (pathname) => /^\/app\/(?:sources|import)(?:\/|$)/u.test(pathname),
  settings: (pathname) => /^\/app\/settings(?:\/|$)/u.test(pathname),
};

/** Whether this place holds the page at `pathname`, its detail pages included. */
export function isShellPlaceCurrent(
  place: ShellPlace,
  pathname: string,
): boolean {
  return SHELL_CURRENT[place.key](pathname);
}

// Art-directed pages draw their own room and keep the one top bar (or hide
// it): the cohort pages, the open cohort, Vision and an event's stage screen.
const OWN_CHROME =
  /^\/(?:cohorts(?:\/|$)|open-cohort(?:\/|$)|vision(?:\/|$)|events\/[^/]+\/stage(?:\/|$))/u;

/** Whether the page at `pathname` keeps the top bar instead of the sidebar. */
export function keepsOwnChrome(pathname: string): boolean {
  return OWN_CHROME.test(pathname);
}

// Every sitemap page needs an inbound link, or search engines treat it as an
// orphan and leave it unindexed. These links are the only path to several.
export const PUBLIC_FOOTER_LINKS = [
  { href: "/spaces", label: "Spaces" },
  { href: "/organizations", label: "Organizations" },
  { href: WEEKLY_COHORT_NIGHT.path, label: "Cohorts" },
  { href: "/open-cohort", label: "Open cohort" },
  { href: "/vision", label: "Vision" },
  { href: "/events", label: "Buffalo calendar" },
  { href: "/events/this-week", label: "This week in Buffalo" },
  { href: "/events/topic/tech", label: "Tech & AI events" },
  { href: "/jobs", label: "Buffalo jobs" },
  { href: "/new-this-week", label: "New this week" },
  { href: "/guides/buffalo-jobs", label: "Buffalo jobs guide" },
  { href: "/guides/learn-ai-buffalo", label: "Buffalo AI guide" },
  { href: "/guides/ai-events-buffalo", label: "AI events guide" },
  { href: "/guides/wny-ai-resources", label: "WNY AI resources" },
  { href: "/data/jobs", label: "Jobs data" },
  { href: JOBS_EDITIONS_PATH, label: "Jobs report" },
  { href: "/reports", label: "All reports" },
  { href: "/chatgpt", label: "Use in ChatGPT" },
  { href: "/developers", label: "For developers and agents" },
  { href: "/methodology/jobs-and-events", label: "Methodology" },
  { href: "/about", label: "About" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
] as const;

// The Map has no footer, so its results end with the pages a visitor or a
// crawler otherwise reaches only from deeper pages.
const MAP_SITE_HREFS = new Set<string>([
  "/spaces",
  "/about",
  "/guides/buffalo-jobs",
  "/guides/learn-ai-buffalo",
  JOBS_EDITIONS_PATH,
  "/methodology/jobs-and-events",
  "/legal/privacy",
  "/legal/terms",
]);

export const MAP_SITE_LINKS = PUBLIC_FOOTER_LINKS.filter((link) =>
  MAP_SITE_HREFS.has(link.href),
);
