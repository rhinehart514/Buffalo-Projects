// What an address someone pastes means, with nothing to read from the page:
// the one public https address it stands for, the id it is kept under, and a
// name that is never just the site's. Pure and client-safe, so the server that
// stores it and the screen that adds it agree on what "the same address" is.

import { LINKED_OWNER } from "./model";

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

/** A stable id from the address: its host and path, in the characters an id allows. */
export function linkedId(url: URL): string {
  const slug = `${url.hostname.replace(/^www\./, "")}${url.pathname}`
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${LINKED_OWNER}/${slug || "page"}`;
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

/** Every id a project already on the table could be kept under for this address. */
export function idsFor(url: URL): string[] {
  const repo = githubRepoOf(url);
  return repo
    ? [`${repo.owner}/${repo.repo}`.toLowerCase(), linkedId(url)]
    : [linkedId(url)];
}

/** True when two ids are the same project: GitHub names ignore case. */
export function sameId(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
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
