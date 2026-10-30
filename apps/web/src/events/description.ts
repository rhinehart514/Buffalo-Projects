import { JSDOM } from "jsdom";

import { MAX_DESCRIPTION_LENGTH } from "./schema";

/**
 * An event's own description, as its source states it: plain text, whitespace
 * collapsed, at most MAX_DESCRIPTION_LENGTH characters. Every reader that
 * gets one from its source passes it through eventDescription; a source that
 * states none leaves the record's description null.
 */

/** A cut at a sentence end is kept only when it keeps at least this much. */
const MIN_SENTENCE_CUT = 200;

const NON_TEXT = /<(script|style|iframe|noscript)\b[\s\S]*?<\/\1\s*>/gi;
/** Block ends and line breaks, which run words together in textContent. */
const BLOCK_END =
  /<\/(?:p|div|li|ul|ol|h[1-6]|tr|td|blockquote|section|article)\s*>|<br\s*\/?>/gi;
/** WordPress page-builder shortcodes: [vc_row], [/vc_column_text css=""]. */
const SHORTCODE = /\[\/?[a-z][\w-]*(?:\s[^\]]*)?\]/gi;
/** Markdown emphasis and escapes (Meetup): **bold**, __bold__, \-. */
const MARKDOWN = /\*\*|__|\\(?=[-*_#>.!()[\]])/g;
/** A bare link, with the "at" or "visit" that pointed to it, not its period. */
const LINK =
  /(?:\b(?:at|on|via|visit|see)\s*:?\s*)?\bhttps?:\/\/\S+?(?=[.,;:!?)]*(?:\s|$))/gi;

const ANCHOR = /<a\b[^>]*>([\s\S]*?)<\/a\s*>/gi;
/** Button labels, which say nothing about the event. */
const CALL_TO_ACTION =
  /^(?:(?:buy|get|purchase|reserve|order) (?:your )?(?:tickets?|seats?|now)|tickets|register(?: now| here)?|rsvp|learn more|more info|click here|book now)[.!]?$/i;

function textOf(value: string): string {
  const html = value
    .replace(NON_TEXT, " ")
    .replace(ANCHOR, (anchor, inner: string) =>
      CALL_TO_ACTION.test(inner.replace(/<[^>]*>/g, "").trim()) ? " " : anchor,
    )
    .replace(BLOCK_END, "$& ");
  return JSDOM.fragment(`<div>${html}</div>`).textContent ?? "";
}

/** Cuts at the last sentence end, or else the last word, within the limit. */
export function clipDescription(
  text: string,
  limit = MAX_DESCRIPTION_LENGTH,
): string {
  if (text.length <= limit) {
    return text;
  }
  const window = text.slice(0, limit);
  let sentenceEnd = -1;
  for (const match of window.matchAll(/[.!?]["')\]]?(?=\s)/g)) {
    sentenceEnd = match.index + match[0].length;
  }
  if (sentenceEnd >= MIN_SENTENCE_CUT) {
    return window.slice(0, sentenceEnd);
  }
  const words = text.slice(0, limit - 1);
  const lastSpace = words.lastIndexOf(" ");
  const cut = (lastSpace > 0 ? words.slice(0, lastSpace) : words).replace(
    /[\s,;:–—-]+$/,
    "",
  );
  return `${cut}…`;
}

/**
 * The source's description as plain text, or null when it states none. Links
 * are dropped (the record already links the source), and a description that
 * only repeats the event's name says nothing.
 */
export function eventDescription(
  raw: string | null | undefined,
  name?: string,
): string | null {
  const text = descriptionText(raw, name);
  return text === null ? null : clipDescription(text);
}

/** eventDescription before the length limit. */
export function descriptionText(
  raw: string | null | undefined,
  name?: string,
): string | null {
  if (!raw) {
    return null;
  }
  const text = textOf(raw)
    .replace(SHORTCODE, " ")
    .replace(MARKDOWN, "")
    .replace(LINK, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?)])/g, "$1")
    .replace(/\(\s*\)/g, "")
    // Icons and separators left in front of the first word ("@ ", "• ").
    .replace(/^[^\p{L}\p{N}"“'(]+/u, "")
    .trim();
  // "No Classes" or a phrase orphaned by a dropped link says nothing.
  if (text.split(" ").filter((word) => /\p{L}{2,}/u.test(word)).length < 5) {
    return null;
  }
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  if (name && normalize(text) === normalize(name)) {
    return null;
  }
  return text;
}
