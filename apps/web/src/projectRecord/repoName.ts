// Repository names, safe in the browser and on the server: what a GitHub
// address or "owner/name" names, and the list an agent's link carries.

/** At most this many repositories in one reading: each one is a full read. */
export const BRING_MAX = 6;

/** "owner/name" for a repository reference, or null when it isn't one. */
export function repoFullName(value: string): string | null {
  const match =
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?(?:[/?#].*)?$/u.exec(
      value.trim(),
    ) ??
    /^([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?$/u.exec(
      value.trim(),
    );
  return match ? `${match[1]}/${match[2]}` : null;
}

const GITHUB_KEY = "repo:github.com/";

/** The GitHub repository a source reads, as "owner/name"; null for any other source. */
export function githubRepoOf(source: {
  readonly kind: string;
  readonly key: string;
}): string | null {
  return source.kind === "repo" && source.key.startsWith(GITHUB_KEY)
    ? repoFullName(source.key.slice(GITHUB_KEY.length))
    : null;
}

/** The repositories a link names: owner/name, each once, at most BRING_MAX. */
export function bringList(value: string): string[] {
  const names = value
    .split(/[\s,]+/u)
    .map((part) => repoFullName(part))
    .filter((name): name is string => name !== null);
  const seen = new Set<string>();
  return names
    .filter((name) => {
      const key = name.toLowerCase();
      return seen.has(key) ? false : (seen.add(key), true);
    })
    .slice(0, BRING_MAX);
}
