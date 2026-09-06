export const PUBLIC_UTILITY_LINKS = [
  { href: "/", label: "Explore" },
  { href: "/spaces", label: "Spaces" },
  { href: "/organizations", label: "Organizations" },
] as const;

/** Jobs and Events are views of discovery, including their detail routes. */
export function isPublicNavigationCurrent(
  href: string,
  pathname: string,
): boolean {
  if (href === "/") {
    return pathname === "/" || /^\/(?:jobs|events)(?:\/|$)/u.test(pathname);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export const PUBLIC_FOOTER_LINKS = [
  { href: "/app/profile", label: "Your profile" },
  { href: "/organizations", label: "Organizations" },
  { href: "/spaces", label: "Spaces" },
  { href: "/open-cohort", label: "Working room" },
  { href: "/events", label: "Buffalo calendar" },
  { href: "/jobs", label: "Buffalo jobs" },
  { href: "/guides/learn-ai-buffalo", label: "Buffalo AI guide" },
  { href: "/reports/buffalo-jobs-august-2026", label: "Jobs report" },
  { href: "/methodology/jobs-and-events", label: "Methodology" },
  { href: "/about", label: "About" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
] as const;
