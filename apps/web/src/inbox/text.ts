// What the email reader and the shared-page reader both do to text. No jsdom
// here: a shared page is read on a request, where jsdom cannot load.

import { INBOX_DOMAIN } from "./contracts";

/** Base for relative links; never a link the reader may pick. */
export const INBOX_BASE_URL = `https://${INBOX_DOMAIN}/`;

const MAX_SUBJECT_CHARS = 300;

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE = /(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g;
export const BARE_URL = /https?:\/\/[^\s<>()[\]"']+/g;

export function redact(text: string): string {
  return text
    .replace(EMAIL, "[email removed]")
    .replace(PHONE, "[phone removed]");
}

export function cleanSubject(subject: string): string {
  return redact(subject.replace(/^(?:\s*(?:re|fwd?|fw)\s*:\s*)+/i, ""))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SUBJECT_CHARS);
}

/** Distinct https hosts the sanitized email links to. */
export function linkedHosts(markdown: string): string[] {
  const hosts = new Set<string>();
  for (const match of markdown.matchAll(BARE_URL)) {
    try {
      const url = new URL(match[0]);
      if (url.protocol === "https:" && url.hostname !== INBOX_DOMAIN) {
        hosts.add(url.hostname);
      }
    } catch {
      // Malformed links provide no host evidence.
    }
  }
  return [...hosts];
}
