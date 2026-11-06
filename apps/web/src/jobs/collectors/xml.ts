import { JSDOM } from "jsdom";

import { CollectorError } from "@/lib/http/collectionTransport";

/** Parse an RSS/Atom document with jsdom's XML parser. */
export function parseXmlDocument(xml: string): Document {
  try {
    return new JSDOM(xml, { contentType: "text/xml" }).window.document;
  } catch (error) {
    throw new CollectorError(
      `Feed was not well-formed XML: ${error instanceof Error ? error.message : String(error)}`,
      "invalid_response",
      null,
      error,
    );
  }
}

/** Direct children of `parent` with the given local name, in any namespace. */
export function xmlChildren(parent: Element, localName: string): Element[] {
  return [...parent.children].filter(
    (element) => element.localName === localName,
  );
}

/** Trimmed text of the first direct child with this local name. */
export function xmlChildText(parent: Element, localName: string) {
  const text = xmlChildren(parent, localName)[0]?.textContent?.trim();
  return text ? text : null;
}

/** Feed titles sometimes embed tabs/newlines; display them on one line. */
export function singleLine(value: string | null): string | null {
  return value === null ? null : value.replace(/\s+/g, " ");
}

/** Visible text of an HTML document or fragment, whitespace-collapsed. */
export function htmlText(html: string): string {
  return (JSDOM.fragment(html).textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Reads a listing total such as "of 152 Jobs" from a rendered search page. */
export function sourceTotalFromHtml(
  html: string,
  pattern: RegExp,
): number | null {
  const { document } = new JSDOM(html).window;
  const text = (document.body?.textContent ?? "").replace(/\s+/g, " ");
  const match = pattern.exec(text)?.[1]?.replace(/,/g, "");
  const total = match ? Number(match) : Number.NaN;
  return Number.isInteger(total) && total >= 0 ? total : null;
}

/** RFC 822 / ISO feed dates become ISO timestamps; unparseable dates are dropped. */
export function feedTimestamp(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString();
}
