// Opens a page someone's agent shared and reduces it to the same Markdown the
// event reader takes from an email. The page is untrusted: it is only ever
// quoted, never followed. parse5 reads it, not jsdom, because this runs on a
// request.

import {
  defaultTreeAdapter,
  parse,
  type DefaultTreeAdapterTypes,
} from "parse5";

import { cleanSubject, redact } from "./text";

import type { CollectorFetcher } from "@/lib/http/collectionTypes";
import { hostnameOf, isPublicSiteName } from "@/lib/http/publicAddress";
import {
  fetchPublic,
  isSafeRemoteUrl,
  type PublicNetwork,
} from "@/lib/http/publicFetch";
import { readRemoteResponseText } from "@/lib/http/responseBody";
import { defaultRobotsGuard } from "@/lib/http/robots";

const USER_AGENT = "BuffaloProjectsRead/1.0 (+https://buffaloprojects.com)";
/** Robots, every redirect and the body together: the caller is waiting. */
const READ_DEADLINE_MS = 12_000;
const MAX_PAGE_BYTES = 2_000_000;
const MAX_PAGE_CHARS = 40_000;
/** Deeper than pages people make. Parsing slows with the square of depth. */
const MAX_DEPTH = 256;
/** Longer unbroken runs are never prose, and make the address search crawl. */
const UNBROKEN_RUN = /[\w.+-]{300,}/g;

export type FindPageRefusal =
  | "not-public"
  | "robots"
  | "unreadable"
  | "not-a-page";

export type FindPage =
  | {
      readonly ok: true;
      /** Where the page really is, after redirects. */
      readonly url: string;
      readonly title: string;
      readonly markdown: string;
    }
  | { readonly ok: false; readonly reason: FindPageRefusal };

type HtmlNode = DefaultTreeAdapterTypes.Node;
type HtmlElement = DefaultTreeAdapterTypes.Element;

const NOISE: ReadonlySet<string> = new Set(
  "script style noscript template svg iframe object nav footer form button select".split(
    " ",
  ),
);
const BLOCKS: ReadonlySet<string> = new Set(
  "p div ul ol section article main header aside table blockquote dl dt dd address figure pre".split(
    " ",
  ),
);
const HEADING = /^h([1-6])$/;

function attribute(element: HtmlElement, name: string): string | null {
  return element.attrs.find((item) => item.name === name)?.value ?? null;
}

/** What a reader never sees is not something the page says. */
function isHidden(element: HtmlElement): boolean {
  return (
    NOISE.has(element.tagName) ||
    attribute(element, "hidden") !== null ||
    attribute(element, "aria-hidden") === "true" ||
    /(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(
      attribute(element, "style") ?? "",
    )
  );
}

function firstNamed(node: HtmlNode, tag: string): HtmlElement | null {
  if (!("childNodes" in node)) {
    return null;
  }
  for (const child of node.childNodes) {
    if (defaultTreeAdapter.isElementNode(child) && child.tagName === tag) {
      return child;
    }
    const inside = firstNamed(child, tag);
    if (inside) {
      return inside;
    }
  }
  return null;
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

function cells(row: HtmlElement, base: string): string[] {
  return row.childNodes.flatMap((child) =>
    defaultTreeAdapter.isElementNode(child) &&
    (child.tagName === "td" || child.tagName === "th")
      ? [oneLine(contents(child, base)).replace(/\|/g, "/")]
      : [],
  );
}

function link(element: HtmlElement, text: string, base: string): string {
  const label = oneLine(text).replace(/[[\]]/g, "");
  let url: URL;
  try {
    url = new URL(attribute(element, "href") ?? "", base);
  } catch {
    return text;
  }
  // A link wrapped around a whole card keeps the card's lines, not the link.
  return label && url.protocol === "https:" && !text.trim().includes("\n")
    ? `[${label}](${url.toString().replace(/[()]/g, encodeURIComponent)})`
    : text;
}

function contents(element: HtmlElement, base: string): string {
  return element.childNodes.map((child) => markdownOf(child, base)).join("");
}

function markdownOf(node: HtmlNode, base: string): string {
  if (defaultTreeAdapter.isTextNode(node)) {
    return node.value.replace(/\s+/g, " ");
  }
  if (!defaultTreeAdapter.isElementNode(node) || isHidden(node)) {
    return "";
  }
  if (node.tagName === "br") {
    return "\n";
  }
  if (node.tagName === "tr") {
    return `\n| ${cells(node, base).join(" | ")} |\n`;
  }
  const inside = contents(node, base);
  const level = HEADING.exec(node.tagName)?.[1];
  if (level) {
    return `\n\n${"#".repeat(Number(level))} ${oneLine(inside)}\n\n`;
  }
  if (node.tagName === "a") {
    return link(node, inside, base);
  }
  if (node.tagName === "li") {
    // A card with its own heading reads as a section, not as a list item.
    return /^#{1,6} /m.test(inside)
      ? `\n\n${inside}\n\n`
      : `\n- ${inside.split("\n").map(oneLine).filter(Boolean).join("\n  ")}\n`;
  }
  return BLOCKS.has(node.tagName) ? `\n\n${inside}\n\n` : inside;
}

/** Throws on a page nested past MAX_DEPTH, before it can tie up the server. */
function parsePage(html: string) {
  let depth = 0;
  return parse(html, {
    treeAdapter: {
      ...defaultTreeAdapter,
      onItemPush: () => {
        depth += 1;
        if (depth > MAX_DEPTH) {
          throw new Error("The page is nested too deeply to read.");
        }
      },
      onItemPop: () => {
        depth -= 1;
      },
    },
  });
}

/** The page's title and what a reader sees, as Markdown. */
export function findPageText(
  html: string,
  url: string,
): { title: string; markdown: string } {
  const page = parsePage(html);
  const root = firstNamed(page, "main") ?? firstNamed(page, "body");
  const titleElement = firstNamed(page, "title") ?? firstNamed(page, "h1");
  const rawTitle = titleElement
    ? titleElement.childNodes
        .map((child) =>
          defaultTreeAdapter.isTextNode(child)
            ? child.value
            : markdownOf(child, url),
        )
        .join("")
    : "";
  const title =
    cleanSubject(rawTitle.slice(0, 1_000).replace(UNBROKEN_RUN, " ")) ||
    new URL(url).hostname;
  const body = (root ? contents(root, url) : "")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_PAGE_CHARS)
    .replace(UNBROKEN_RUN, " ");
  return { title, markdown: redact(body) };
}

const refused = (reason: FindPageRefusal): FindPage => ({ ok: false, reason });

function isPublicPageUrl(url: URL): boolean {
  return (
    url.protocol === "https:" &&
    isSafeRemoteUrl(url) &&
    isPublicSiteName(hostnameOf(url))
  );
}

async function read(
  address: URL,
  signal: AbortSignal,
  network: PublicNetwork,
  robotsFetch: CollectorFetcher,
): Promise<FindPage> {
  if (!isPublicPageUrl(address)) {
    return refused("not-public");
  }
  let current = address;
  let stopped: FindPageRefusal | null = null;
  const response = await fetchPublic(
    address.toString(),
    {
      headers: {
        Accept: "text/html,application/xhtml+xml;q=0.9",
        "User-Agent": USER_AGENT,
      },
      signal,
    },
    {
      ...network,
      // Every address on the way must be public, https and open to readers.
      allowHop: async (url) => {
        if (!isPublicPageUrl(url)) {
          stopped = "not-public";
          return false;
        }
        const verdict = await defaultRobotsGuard(robotsFetch).check(
          url.toString(),
          USER_AGENT,
        );
        if (!verdict.allowed) {
          stopped = verdict.reason === "disallowed" ? "robots" : "unreadable";
          return false;
        }
        current = url;
        return true;
      },
    },
  );
  if (!response) {
    return refused(stopped ?? "unreadable");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    return refused("unreadable");
  }
  if (
    !/\b(?:text\/html|xhtml)\b/i.test(
      response.headers.get("content-type") ?? "",
    )
  ) {
    await response.body?.cancel().catch(() => undefined);
    return refused("not-a-page");
  }
  const html = await readRemoteResponseText(response, MAX_PAGE_BYTES);
  if (html === null) {
    return refused("unreadable");
  }
  current.hash = "";
  return {
    ok: true,
    url: current.toString(),
    ...findPageText(html, current.toString()),
  };
}

/** Reads the page at an address, or says why not. The reader never throws. */
export function createFindPageReader(
  network: PublicNetwork = {},
): (address: URL) => Promise<FindPage> {
  // One per reader: the robots guard keeps a cache for each fetcher.
  const robotsFetch: CollectorFetcher = async (url, init) => {
    const response = await fetchPublic(url, init ?? {}, network);
    if (!response) {
      throw new Error("could not be reached");
    }
    return response;
  };
  return async (address) => {
    const deadline = AbortSignal.timeout(READ_DEADLINE_MS);
    const tooLong = new Promise<FindPage>((resolve) => {
      deadline.addEventListener("abort", () => resolve(refused("unreadable")), {
        once: true,
      });
    });
    try {
      return await Promise.race([
        read(address, deadline, network, robotsFetch),
        tooLong,
      ]);
    } catch {
      return refused("unreadable");
    }
  };
}

export const readFindPage = createFindPageReader();
