/**
 * How job URLs are spelled. Kept apart from `publicIndex` so the edge
 * middleware can read a job URL without loading the jobs snapshot.
 *
 * A job slug is `<employer>-<title>` (the readable part) followed by a hash of
 * the posting's source identity: `tops-markets-cashier-1x2y3z`.
 */

/** Source ids of openings an Organization's own team posted on Buffalo Projects. */
export const ORGANIZATION_SOURCE_PREFIX = "organization:";

const SLUG_LIMIT = 72;

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_LIMIT)
    .replace(/-+$/g, "");
}

/** FNV-1a, base 36: short, stable across runs, and cheap at the edge. */
export function stableHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/** The readable part of a job slug, before the identity hash. */
export function readableJobSlug(employer: string, title: string): string {
  return slugify(`${employer}-${title}`) || "opening";
}

/**
 * The end of a posted job's address: `p` and a seven-character hash. It is one
 * character longer than any hash of a job we read, so `parseJobSlug` refuses
 * it and the middleware, whose table of closed jobs is built once a day, never
 * sends a job posted a minute ago to its employer's page.
 */
export function postedJobKey(sourceId: string, postingId: string): string {
  return `p${stableHash(`${sourceId}:${postingId}`).padStart(7, "0")}`;
}

/** The posted job's key at the end of an address, or null when it has none. */
export function postedJobKeyIn(slug: string): string | null {
  return /-(p[a-z0-9]{7})$/u.exec(slug)?.[1] ?? null;
}

/**
 * The page of a job its employer posted here. It is named by the posting, not
 * by where people apply, so it keeps its address when that changes.
 */
export function postedJobPath(
  organization: { readonly id: string; readonly displayName: string },
  posting: { readonly id: string; readonly title: string },
): string {
  const key = postedJobKey(
    `${ORGANIZATION_SOURCE_PREFIX}${organization.id}`,
    posting.id,
  );
  return `/jobs/${readableJobSlug(organization.displayName, posting.title)}-${key}`;
}

/**
 * A requested job slug split into its readable part and identity hash, or
 * null when it cannot be one (no hash, or characters slugs never contain).
 */
export function parseJobSlug(
  slug: string,
): { readonly readable: string; readonly hash: string } | null {
  const match = /^([a-z0-9]+(?:-[a-z0-9]+)*)-([a-z0-9]{1,7})$/u.exec(slug);
  return match ? { readable: match[1]!, hash: match[2]! } : null;
}
