import type { DiscoveredLink } from "./integrations";
/** Spend bounded traversal capacity on reusable infrastructure before navigation. */
export function prioritizeLinks(
  links: readonly DiscoveredLink[],
): DiscoveredLink[] {
  const score = (link: DiscoveredLink) =>
    (link.mechanism ? 4 : 0) +
    (/api|feed|sitemap|metadata|catalog/i.test(link.reason) ? 3 : 0);
  return [...links].sort((a, b) => score(b) - score(a));
}
export function normalizedTitle(value: string): string {
  return value.trim().toLocaleLowerCase("en-US").replace(/\s+/g, " ");
}
