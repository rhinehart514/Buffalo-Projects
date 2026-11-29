import { isAsksPath } from "@/components/public/asksIndex";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { JOBS_EDITIONS_PATH } from "@/reports/jobsEditionPaths";

// The two places in the one site bar, on the Map and off it: what is open in
// WNY, and the people making things. Asks sit inside Builders because every
// ask comes from a builder's Project. Cohorts and Spaces are in the footer.
export const BUILDERS_PATH = "/builders";

export const PUBLIC_UTILITY_LINKS = [
  { href: "/", label: "Explore Buffalo" },
  { href: BUILDERS_PATH, label: "Builders" },
] as const;

// Where a builder reads, joins or starts: the directory, a builder's page,
// asks, and the two ways in.
const BUILDER_PATH = /^\/(?:builders|b|grid|beta)(?:\/|$)/u;

/**
 * Jobs and Events are views of discovery, including their detail routes.
 * Builders holds builder pages and asks.
 */
export function isPublicNavigationCurrent(
  href: string,
  pathname: string,
): boolean {
  if (href === "/") {
    return pathname === "/" || /^\/(?:jobs|events)(?:\/|$)/u.test(pathname);
  }
  if (href === BUILDERS_PATH) {
    return BUILDER_PATH.test(pathname) || isAsksPath(pathname);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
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
