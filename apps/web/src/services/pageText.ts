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

/**
 * Reduces an HTML page to Markdown the model can read. Links become absolute so
 * an extracted event URL can be checked against the same text.
 */
export function htmlToMarkdown(html: string, pageUrl: string): string {
  const { document } = new JSDOM(html.replace(STYLE_BLOCK, " "), {
    url: pageUrl,
  }).window;
  for (const node of document.querySelectorAll(NOISE_SELECTOR)) {
    node.remove();
  }
  for (const link of document.querySelectorAll("a[href]")) {
    const href = (link as HTMLAnchorElement).href;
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
  const { document } = new JSDOM(html.replace(STYLE_BLOCK, " ")).window;
  for (const node of document.querySelectorAll(NOISE_SELECTOR)) {
    node.remove();
  }
  const root = document.querySelector("main") ?? document.body;
  return (root.textContent ?? "").replace(/\s+/g, " ").trim();
}
