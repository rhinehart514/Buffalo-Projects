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

const NAMED = new Map<string, string>([
  ["amp", "&"],
  ["quot", '"'],
  ["apos", "'"],
  ["lt", "<"],
  ["gt", ">"],
  ["nbsp", " "],
  ["ndash", "–"],
  ["mdash", "—"],
  ["middot", "·"],
  ["bull", "•"],
  ["hellip", "…"],
  ["rsquo", "’"],
  ["lsquo", "‘"],
  ["rdquo", "”"],
  ["ldquo", "“"],
]);

function decodeOnce(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (whole, body: string) => {
      if (body[0] === "#") {
        const code =
          body[1] === "x" || body[1] === "X"
            ? Number.parseInt(body.slice(2), 16)
            : Number.parseInt(body.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : whole;
      }
      return NAMED.get(body.toLowerCase()) ?? whole;
    },
  );
}

/**
 * Text as a person would read it. Some pages encode twice ("&amp;#064;"), so
 * decoding runs until nothing changes, at most three times.
 */
export function decode(text: string): string {
  let current = text;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = decodeOnce(current);
    if (next === current) {
      break;
    }
    current = next;
  }
  return current.replace(/\s+/g, " ").trim();
}

/** Statuses a page sends to a reader it won't serve, rather than "not found". */
const REFUSED = new Set([401, 403, 429, 451, 503, 999]);

/** Titles of the wall a site puts up instead of itself. Never a project's name. */
const WALL =
  /checking your browser|just a moment|attention required|are you a robot|recaptcha|captcha|access denied|security check|verify you are human|sign up \| linkedin|log ?in or sign up|request blocked|pardon our interruption/i;

export { linkedId };

/** A page that wouldn't show itself: only its address is known. */
function bare(url: URL, now: Date): ImportedProject {
  const host = url.hostname.replace(/^www\./, "");
  const path = url.pathname.split("/").filter(Boolean).slice(0, 2).join("/");
  return {
    fullName: linkedId(url),
    // Until the person names it: "etsy.com/shop/buffaloprint", not "etsy.com".
    name: (path ? `${host}/${path}` : host).slice(0, 120),
    owner: LINKED_OWNER,
    ownerIsOrg: false,
    private: false,
    description: null,
    topics: [],
    languages: [],
    liveUrl: url.href.slice(0, 500),
    liveUrlSource: "homepage",
    // It refused to show itself; that says nothing about whether it is up.
    liveStatus: null,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    pictureUrl: null,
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
  };
}

export type LinkedRead =
  | {
      project: ImportedProject;
      /** What the page answered, a refusal included. */
      status: number;
      /**
       * The site would not show itself to a reader (a sign-in or robot wall).
       * The project is kept under its address; the person names it.
       */
      walled?: true;
    }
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
  if (!page.ok && !REFUSED.has(page.status)) {
    return { problem: "no-answer" };
  }
  const html = page.ok
    ? (await page.text().catch(() => "")).slice(0, 200_000)
    : "";
  const title =
    meta(html, ["og:site_name"]) ??
    meta(html, ["og:title", "twitter:title"]) ??
    decode(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "");
  const walled = !page.ok || WALL.test(title);
  if (walled) {
    return { project: bare(url, now), status: page.status, walled: true };
  }
  return {
    status: page.status,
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
