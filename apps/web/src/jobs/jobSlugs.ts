/**
 * How job URLs are spelled. Kept apart from `publicIndex` so the edge
 * middleware can read a job URL without loading the jobs snapshot.
 *
 * A job slug is `<employer>-<title>` (the readable part) followed by a hash of
 * the posting's source identity: `tops-markets-cashier-1x2y3z`.
 */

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
 * A requested job slug split into its readable part and identity hash, or
 * null when it cannot be one (no hash, or characters slugs never contain).
 */
export function parseJobSlug(
  slug: string,
): { readonly readable: string; readonly hash: string } | null {
  const match = /^([a-z0-9]+(?:-[a-z0-9]+)*)-([a-z0-9]{1,7})$/u.exec(slug);
  return match ? { readable: match[1]!, hash: match[2]! } : null;
}
