// Who may see what a connection posted. A connection's Results are the
// owner's and their team's. They reach anyone else only through a column the
// owner chose to share, and never a public page. Pure and client-safe.

import { type PostedBy, type StoredCheck } from "@buffalo/schema";

/** True when an outside system posted this, as the server recorded it. */
export function postedByConnection(check: {
  postedBy?: PostedBy | undefined;
}): boolean {
  return check.postedBy?.kind === "connection";
}

/**
 * What people who were sent a link may see: everything an owner or an agent
 * posted, and a connection's Result only in a column the owner shared.
 */
export function visibleToLinks(
  checks: readonly StoredCheck[],
  shared: ReadonlySet<string> | readonly string[],
): StoredCheck[] {
  const open = new Set(shared);
  return checks.filter(
    (check) => !postedByConnection(check) || open.has(check.analysis),
  );
}

/** What a public page may see of results: nothing a connection posted, ever. */
export function visibleToPublic(checks: readonly StoredCheck[]): StoredCheck[] {
  return checks.filter((check) => !postedByConnection(check));
}

/** The words for a column's setting, as the menu says them. */
export const SHARING_WORDS = {
  team: "Team only",
  link: "People you send it to",
} as const;
