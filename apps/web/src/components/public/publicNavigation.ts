import { isAsksPath } from "@/components/public/asksIndex";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { JOBS_EDITIONS_PATH } from "@/reports/jobsEditionPaths";

// The one site bar, on the Map and off it: the four things people come for.
// Asks sit inside Builders because every ask comes from a builder's Project.
export const BUILDERS_PATH = "/builders";

export const PUBLIC_UTILITY_LINKS = [
  { href: "/jobs", label: "Jobs" },
  { href: "/events", label: "Events" },
  { href: BUILDERS_PATH, label: "Builders" },
  { href: "/organizations", label: "Organizations" },
] as const;

// Where a builder reads, joins or starts: the directory, a builder's page,
// asks, and the two ways in.
const BUILDER_PATH = /^\/(?:builders|b|grid|beta)(?:\/|$)/u;

/**
 * A place is current on its own page and every page under it. Builders also
 * holds builder pages and asks.
 */
export function isPublicNavigationCurrent(
  href: string,
  pathname: string,
): boolean {
  if (href === BUILDERS_PATH) {
    return BUILDER_PATH.test(pathname) || isAsksPath(pathname);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Every sitemap page needs an inbound link, or search engines treat it as an
// orphan and leave it unindexed. The footer carries the pages no hub links to.
interface FooterLink {
  readonly href: string;
  readonly label: string;
}

export const PUBLIC_FOOTER_GROUPS: readonly {
  readonly label: string;
  readonly links: readonly FooterLink[];
}[] = [
  {
    label: "Around Buffalo",
    links: [
      { href: WEEKLY_COHORT_NIGHT.path, label: "Tuesday nights" },
      { href: "/events/this-week", label: "This week in Buffalo" },
      { href: "/new-this-week", label: "New this week" },
      { href: "/events/topic/tech", label: "Tech & AI events" },
    ],
  },
  {
    label: "Data and guides",
    links: [
      { href: "/data/jobs", label: "Jobs data" },
      { href: JOBS_EDITIONS_PATH, label: "Jobs report" },
      { href: "/guides/buffalo-jobs", label: "Buffalo jobs guide" },
      { href: "/guides/learn-ai-buffalo", label: "Buffalo AI guide" },
      { href: "/developers", label: "API and MCP" },
    ],
  },
  {
    label: "Buffalo Projects",
    links: [
      { href: "/about", label: "About" },
      { href: "/legal/privacy", label: "Privacy" },
      { href: "/legal/terms", label: "Terms" },
    ],
  },
];

export const PUBLIC_FOOTER_LINKS = PUBLIC_FOOTER_GROUPS.flatMap(
  (group) => group.links,
);

// The Map has no footer, so its results end with the pages a visitor or a
// crawler otherwise reaches only from deeper pages.
const MAP_SITE_HREFS = new Set<string>([
  WEEKLY_COHORT_NIGHT.path,
  "/about",
  "/guides/buffalo-jobs",
  "/guides/learn-ai-buffalo",
  JOBS_EDITIONS_PATH,
  "/data/jobs",
  "/legal/privacy",
  "/legal/terms",
]);

export const MAP_SITE_LINKS = PUBLIC_FOOTER_LINKS.filter((link) =>
  MAP_SITE_HREFS.has(link.href),
);
