// What an address someone pastes means, with nothing to read from the page:
// the one public https address it stands for, and a name that is never just
// the site's. Pure and client-safe, so the server that reads it and the screen
// that adds it agree on what "the same address" is.

/** The one https address a pasted line stands for, without its fragment or tracking. */
export function normalizeAddress(address: string): URL | null {
  const text = address.trim();
  if (!text) {
    return null;
  }
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    url.protocol = "https:";
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$|ref$)/i.test(key)) {
        url.searchParams.delete(key);
      }
    }
    return url;
  } catch {
    return null;
  }
}

/** "owner/repo" when the address is a GitHub repository (or a page inside one). */
export function githubRepoOf(url: URL): { owner: string; repo: string } | null {
  if (url.hostname.replace(/^www\./, "") !== "github.com") {
    return null;
  }
  const [owner, rawRepo] = url.pathname.split("/").filter(Boolean);
  const repo = rawRepo?.replace(/\.git$/i, "");
  return owner && repo ? { owner, repo } : null;
}

/**
 * What to call it. A GitHub repository is its repo's name, because every
 * repository's page title is "GitHub". Otherwise the page's own title, unless
 * it is only the site's name.
 */
export function nameFor(url: URL, title: string): string {
  const repo = githubRepoOf(url);
  if (repo) {
    return repo.repo;
  }
  const host = url.hostname.replace(/^www\./, "");
  const plain = title.trim();
  const generic = new Set([host, host.split(".")[0] ?? host]);
  return (plain && !generic.has(plain.toLowerCase()) ? plain : host).slice(
    0,
    120,
  );
}
