import { JSDOM } from "jsdom";
import TurndownService from "turndown";

import { isSafeLinkUrl } from "@/lib/safeLinkUrl";

const NOISE_SELECTOR =
  "script, style, noscript, svg, iframe, nav, header, footer, form, [aria-hidden='true']";

/**
 * Style blocks are noise here, and jsdom's parser throws on some real ones
 * ("border: inherit"), which would end a whole refresh over one page.
 */
const STYLE_BLOCK = /<style\b[^>]*>[\s\S]*?<\/style\s*>/giu;

let reader: Document | null = null;

/**
 * Puts a page in the one document every read shares, so read what you need
 * before the next page replaces it. A window per page held 0.8 MB each until
 * the loop reading them ended (measured 12/30/2026), and the jobs refresh
 * reads every description in one loop; a document per page was never freed.
 * The document has no window, so nothing in a page loads, and no address of
 * its own, so resolve its links yourself.
 */
function openPage(html: string): Document {
  reader ??= new (new JSDOM("").window.DOMParser)().parseFromString(
    "",
    "text/html",
  );
  reader.documentElement.innerHTML = html.replace(STYLE_BLOCK, " ");
  return reader;
}

function resolved(address: string, base: string): string | null {
  return URL.canParse(address, base) ? new URL(address, base).href : null;
}

/** What a page's relative links are relative to: its own <base>, or its address. */
function linkBase(document: Document, pageUrl: string): string {
  const stated = document.querySelector("base[href]")?.getAttribute("href");
  return (stated && resolved(stated, pageUrl)) || pageUrl;
}

/**
 * Reduces an HTML page to Markdown the model can read. Links become absolute so
 * an extracted event URL can be checked against the same text.
 */
export function htmlToMarkdown(html: string, pageUrl: string): string {
  const document = openPage(html);
  const base = linkBase(document, pageUrl);
  for (const node of document.querySelectorAll(NOISE_SELECTOR)) {
    node.remove();
  }
  for (const link of document.querySelectorAll("a[href]")) {
    const stated = link.getAttribute("href") ?? "";
    // An address no browser can read stays as written.
    const href = resolved(stated, base) ?? stated;
    if (isSafeLinkUrl(href)) {
      link.setAttribute("href", href);
    } else {
      link.removeAttribute("href");
    }
  }
  for (const media of document.querySelectorAll("img[src]")) {
    if (!isSafeLinkUrl(media.getAttribute("src") ?? "")) {
      media.removeAttribute("src");
    }
  }
  const root = document.querySelector("main") ?? document.body;
  const turndown = new TurndownService({ headingStyle: "atx" });
  return turndown
    .turndown(root.innerHTML)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * A page's visible main text on one line, without links, so per-load tokens
 * in URLs don't make an unchanged page read as new.
 */
export function htmlToText(html: string): string {
  const document = openPage(html);
  for (const node of document.querySelectorAll(NOISE_SELECTOR)) {
    node.remove();
  }
  const root = document.querySelector("main") ?? document.body;
  return (root.textContent ?? "").replace(/\s+/g, " ").trim();
}
