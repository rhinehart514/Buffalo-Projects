import { BUILD_AREA_PATH, isBuildAreaPath } from "@/building/buildArea";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { JOBS_EDITIONS_PATH } from "@/reports/jobsEditionPaths";

// The space lives inside the next-night chip; the bar stays brand, Explore
// Buffalo, Build, the night, and You. Build is the one way into the building
// side: the ship log, asks, exhibits, the science fair and production.
export const PUBLIC_UTILITY_LINKS = [
  { href: "/", label: "Explore Buffalo" },
  { href: "/opportunities", label: "Opportunities" },
  { href: BUILD_AREA_PATH, label: "Build" },
] as const;

/**
 * Jobs and Events are views of discovery, including their detail routes.
 * Ask, exhibit and output detail pages sit inside Build.
 */
export function isPublicNavigationCurrent(
  href: string,
  pathname: string,
): boolean {
  if (href === "/") {
    return pathname === "/" || /^\/(?:jobs|events)(?:\/|$)/u.test(pathname);
  }
  if (href === BUILD_AREA_PATH) {
    return isBuildAreaPath(pathname);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Every sitemap page needs an inbound link, or search engines treat it as an
// orphan and leave it unindexed. These links are the only path to several.
export const PUBLIC_FOOTER_LINKS = [
  { href: "/opportunities", label: "Opportunities to act on" },
  { href: "/app/opportunities", label: "Your opportunity projects" },
  { href: "/app/profile", label: "Your profile" },
  { href: "/spaces", label: "Spaces" },
  { href: "/organizations", label: "Organizations" },
  { href: "/builders", label: "Builders" },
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
  "/opportunities",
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
