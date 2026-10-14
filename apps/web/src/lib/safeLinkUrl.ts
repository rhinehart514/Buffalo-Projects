import { z } from "zod";

const ALLOWED_SCHEMES = new Set(["http", "https", "mailto"]);

/**
 * Browsers ignore ASCII tab/newline anywhere in a URL and trim leading C0
 * controls and spaces, so "  java\tscript:" still runs. Normalize the same way
 * before reading the scheme. HTML entities are decoded by the parser before
 * attribute values reach us, so this sees "javascript:" for "&#106;avascript:".
 */
function normalizedUrl(value: string): string {
  // Percent-encoded schemes are inert in browsers, but decoding first keeps
  // the check conservative: anything that decodes to a scheme is judged by it.
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    // Malformed escapes: judge the raw value.
  }
  // eslint-disable-next-line no-control-regex -- matches the WHATWG URL parser's stripping of C0 controls.
  return decoded.replace(/[\t\n\r]/gu, "").replace(/^[\u0000- ]+/u, "");
}

/**
 * True when a link/media URL is relative or uses http, https, or mailto.
 * Rejects javascript:, data:, vbscript:, and any other scheme regardless of
 * case or embedded whitespace.
 */
export function isSafeLinkUrl(value: string): boolean {
  const url = normalizedUrl(value);
  const scheme = /^([a-z][a-z0-9+.-]*):/iu.exec(url)?.[1];
  if (!scheme) {
    // No scheme: relative path, fragment, or query. A colon before any of
    // "/?#" would have matched above, so this cannot smuggle a scheme.
    return true;
  }
  return ALLOWED_SCHEMES.has(scheme.toLowerCase());
}

/** The value shapes hast allows on an element property. */
type HastPropertyValue =
  | boolean
  | number
  | string
  | null
  | undefined
  | ReadonlyArray<string | number>;

interface HastElementLike {
  type: string;
  tagName?: string;
  properties?: Record<string, HastPropertyValue>;
  children?: HastElementLike[];
}

const URL_PROPERTIES = [
  "href",
  "src",
  "action",
  "formAction",
  "poster",
  "cite",
] as const;

/** Remove URL attributes whose scheme is not http, https, or mailto. */
export function stripUnsafeHastUrls(node: HastElementLike): void {
  if (node.type === "element" && node.properties) {
    for (const key of URL_PROPERTIES) {
      const value = node.properties[key];
      if (value === undefined || value === null) {
        continue;
      }
      // Anything that is not a plain string is unexpected for a URL: drop it.
      const url = z.string().safeParse(value);
      if (!url.success || !isSafeLinkUrl(url.data)) {
        delete node.properties[key];
      }
    }
  }
  node.children?.forEach(stripUnsafeHastUrls);
}
