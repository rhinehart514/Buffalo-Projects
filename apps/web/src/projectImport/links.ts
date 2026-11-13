import "server-only";

import { iconFromHtml, pictureFromHtml, type ImportedProject } from "./github";
import { linkedId, nameFor, normalizeAddress } from "./linkAddress";
import { LINKED_OWNER } from "./model";
import { publicFetch } from "./picture";

/**
 * A project added by its address: a shop, a menu, a program, anything with a
 * page. Only what that page says about itself is kept: its title, its own
 * description, its mark and its picture. Nothing is inferred.
 */

function meta(html: string, names: readonly string[]): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const name = /(?:property|name)=["']([^"']+)["']/i.exec(tag)?.[1];
    const content = /content=["']([^"']*)["']/i.exec(tag)?.[1];
    if (name && content?.trim() && names.includes(name.toLowerCase())) {
      return decode(content);
    }
  }
  return null;
}

function decode(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export { linkedId };

export type LinkedRead =
  | { project: ImportedProject }
  | { problem: "not-public" | "no-answer" };

/** Read the page at an address and say what it is, in its own words. */
export async function readLinkedProject(
  address: string,
  now: Date,
  fetcher: typeof fetch = fetch,
): Promise<LinkedRead> {
  const url = normalizeAddress(address);
  if (!url) {
    return { problem: "not-public" };
  }
  const page = await publicFetch(url.href, fetcher);
  if (!page) {
    return { problem: "not-public" };
  }
  if (!page.ok) {
    return { problem: "no-answer" };
  }
  const html = (await page.text().catch(() => "")).slice(0, 200_000);
  const title =
    meta(html, ["og:site_name"]) ??
    meta(html, ["og:title", "twitter:title"]) ??
    decode(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "");
  return {
    project: {
      fullName: linkedId(url),
      name: nameFor(url, title),
      owner: LINKED_OWNER,
      ownerIsOrg: false,
      private: false,
      description:
        meta(html, ["og:description", "description"])?.slice(0, 500) ?? null,
      topics: [],
      languages: [],
      liveUrl: url.href.slice(0, 500),
      liveUrlSource: "homepage",
      liveStatus: page.status,
      lastDeploy: null,
      deployHistory: [],
      iconUrl: iconFromHtml(html, url.href),
      pictureUrl: pictureFromHtml(html, url.href),
      lastCommit: null,
      pushedAt: now.toISOString(),
      commits30d: 0,
      commitsCapped: false,
      agentCommits30d: 0,
      activeDays30d: 0,
      commitsByDay: [],
      people: [],
      agents: [],
      stage: "live",
      findings: [],
    },
  };
}
