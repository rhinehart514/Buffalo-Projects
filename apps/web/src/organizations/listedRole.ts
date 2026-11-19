/**
 * Before a team posts a role, the roles its page already lists from sources
 * that look like the same one. Client-safe and pure: the composer asks while
 * the name is typed, and offers to confirm the listed role instead of posting
 * a second copy of it.
 */

function words(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/&/gu, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

/** Same words, or every word of the shorter title (two or more) in the longer. */
export function sameRole(one: string, other: string): boolean {
  const a = words(one);
  const b = words(other);
  if (a.length === 0 || b.length === 0) {
    return false;
  }
  if (a.join(" ") === b.join(" ")) {
    return true;
  }
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  const within = new Set(longer);
  return shorter.length >= 2 && shorter.every((word) => within.has(word));
}

export function listedMatches<Role extends { readonly title: string }>(
  typed: string,
  roles: readonly Role[],
): Role[] {
  return roles.filter((role) => sameRole(typed, role.title));
}
