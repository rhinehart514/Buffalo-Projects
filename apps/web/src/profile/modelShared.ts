// What the profile's screens share: a person as a face and the days worth
// drawing. Pure.

import { initials } from "@/components/ui/initials";

/** A GitHub login's own picture. The host is one the page already allows. */
export function githubPhoto(login: string): string {
  return `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=112`;
}

export { initials };

/**
 * The days worth drawing: from a few days before the first open to today,
 * never fewer than four weeks. Days before anyone opened it are all zero,
 * so cutting them changes no count.
 */
export function recentDays(days: readonly number[]): readonly number[] {
  const first = days.findIndex((count) => count > 0);
  const start =
    first === -1 ? days.length - 28 : Math.min(first - 3, days.length - 28);
  return days.slice(Math.max(0, start));
}
