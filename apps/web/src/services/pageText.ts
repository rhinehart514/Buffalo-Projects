import { JSDOM } from "jsdom";
import TurndownService from "turndown";

const NOISE_SELECTOR =
  "script, style, noscript, svg, iframe, nav, header, footer, form, [aria-hidden='true']";

/**
 * Reduces an HTML page to Markdown the model can read. Links become absolute so
 * an extracted event URL can be checked against the same text.
 */
export function htmlToMarkdown(html: string, pageUrl: string): string {
  const { document } = new JSDOM(html, { url: pageUrl }).window;
  for (const node of document.querySelectorAll(NOISE_SELECTOR)) {
    node.remove();
  }
  for (const link of document.querySelectorAll("a[href]")) {
    link.setAttribute("href", (link as HTMLAnchorElement).href);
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
  const { document } = new JSDOM(html).window;
  for (const node of document.querySelectorAll(NOISE_SELECTOR)) {
    node.remove();
  }
  const root = document.querySelector("main") ?? document.body;
  return (root.textContent ?? "").replace(/\s+/g, " ").trim();
}
