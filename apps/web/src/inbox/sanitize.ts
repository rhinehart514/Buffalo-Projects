// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EMAIL SANITIZING
// Reduces a received email to the Markdown the event reader needs and nothing
// more: no images or tracking pixels, no tracking parameters or click
// wrappers, no unsubscribe or footer blocks, no forwarder header, and no
// email addresses or phone numbers. Pure code; no model.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { JSDOM } from "jsdom";

import { INBOX_DOMAIN } from "./contracts";

import { htmlToMarkdown } from "@/services/pageText";

/** Base for relative links; never a link the reader may pick. */
export const INBOX_BASE_URL = `https://${INBOX_DOMAIN}/`;

const MAX_MARKDOWN_CHARS = 100_000;
const MAX_SUBJECT_CHARS = 300;

const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "msclkid",
  "yclid",
  "igshid",
  "mkt_tok",
  "vero_id",
  "vero_conv",
  "ck_subscriber_id",
  "oly_anon_id",
  "oly_enc_id",
  "rb_clickid",
  "sc_cid",
  "s_cid",
  "trk",
  "trkcampaign",
  "wickedid",
  "_ke",
  "e",
]);
const TRACKING_PREFIXES = ["utm_", "mc_", "_hs", "hs_", "pk_", "mtm_", "ml_"];

/** Query parameters a click wrapper uses to carry the real destination. */
const REDIRECT_PARAMS = [
  "url",
  "u",
  "redirect",
  "redirect_url",
  "target",
  "dest",
  "destination",
  "link",
  "q",
];

/** Click-tracking hosts whose destination is not visible in the link. */
const TRACKING_HOST_SUFFIXES = [
  "list-manage.com",
  "sendgrid.net",
  "rs6.net",
  "hubspotlinks.com",
  "hubspotemail.net",
  "mjt.lu",
  "mlsend.com",
  "exct.net",
  "createsend1.com",
  "cmail19.com",
  "cmail20.com",
  "beehiiv.com",
  "sendibt3.com",
  "sendibm1.com",
  "convertkit-mail.com",
  "convertkit-mail2.com",
  "mailchi.mp",
];

const META_LINK_TEXT =
  /unsubscribe|opt[\s-]?out|manage (?:your )?(?:email )?(?:preferences|subscription)|update (?:your )?(?:preferences|profile|subscription)|email preferences|view (?:this email |it )?(?:in (?:your |a )?browser|online|as a web ?page)|forward to a friend|why did i get this|add us to your address book/i;
const META_LINK_HREF =
  /unsubscribe|optout|opt-out|\/preferences|\/profile\?|forward-?to-?friend|\/manage-?subscription|list-manage\.com\/(?:about|profile|vcard)/i;

const FOOTER_LINE =
  /you(?:'|’| a)re receiving this|you received this (?:e-?mail|message)|our mailing address is|unsubscribe|update your preferences|manage (?:your )?(?:email )?preferences|copyright\s*(?:©|\(c\))|©\s*\d{4}|this e-?mail was sent to|no longer wish to receive|want to change how you receive/i;

const FORWARD_MARKER =
  /^[\\>\s*_]*(?:-{2,}\s*forwarded message\s*-{2,}|begin forwarded message:?|-{3,}\s*original message\s*-{3,})/i;
const FORWARD_HEADER =
  /^[>\s*_]*(?:from|sent|date|subject|to|cc|reply-to)[*_]*\s*:/i;

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE = /(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g;
const BARE_URL = /https?:\/\/[^\s<>()[\]"']+/g;

function hostMatches(host: string, suffixes: readonly string[]): boolean {
  return suffixes.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
}

/**
 * A link without its tracking: wrapped destinations unwrapped, tracking
 * parameters dropped. Null for a link to drop entirely (not https, a
 * preferences link, or a tracker whose destination is hidden).
 */
export function cleanLink(raw: string, depth = 0): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim(), INBOX_BASE_URL);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  if (META_LINK_HREF.test(url.toString())) {
    return null;
  }
  if (depth < 2) {
    for (const name of REDIRECT_PARAMS) {
      const target = url.searchParams.get(name);
      if (target && /^https?:\/\//i.test(target)) {
        return cleanLink(target, depth + 1);
      }
    }
  }
  if (
    hostMatches(url.hostname, TRACKING_HOST_SUFFIXES) ||
    (url.hostname.endsWith("substack.com") &&
      url.pathname.startsWith("/redirect"))
  ) {
    return null;
  }
  for (const name of [...url.searchParams.keys()]) {
    const lower = name.toLowerCase();
    if (
      TRACKING_PARAMS.has(lower) ||
      TRACKING_PREFIXES.some((prefix) => lower.startsWith(prefix))
    ) {
      url.searchParams.delete(name);
    }
  }
  url.protocol = "https:";
  url.hash = "";
  return url.toString();
}

/** Resend may return HTML as a data: URI. */
export function decodeHtml(html: string): string {
  const match = /^data:([^,]*),(.*)$/s.exec(html.trim());
  if (!match) {
    return html;
  }
  const [, meta = "", payload = ""] = match;
  return meta.includes(";base64")
    ? Buffer.from(payload, "base64").toString("utf8")
    : decodeURIComponent(payload);
}

function htmlBody(html: string): string {
  const { document } = new JSDOM(decodeHtml(html)).window;
  for (const node of document.querySelectorAll(
    "head, script, style, img, picture, video, audio, svg, iframe, object, form",
  )) {
    node.remove();
  }
  for (const link of document.querySelectorAll("a")) {
    const href = link.getAttribute("href") ?? "";
    const text = link.textContent ?? "";
    if (META_LINK_TEXT.test(text) || META_LINK_HREF.test(href)) {
      link.remove();
      continue;
    }
    const cleaned = /^(?:mailto|tel|sms):/i.test(href) ? null : cleanLink(href);
    if (cleaned) {
      link.setAttribute("href", cleaned);
    } else {
      link.replaceWith(document.createTextNode(text));
    }
  }
  return htmlToMarkdown(
    `<body>${document.body?.innerHTML ?? ""}</body>`,
    INBOX_BASE_URL,
  );
}

/** Drops a forwarder's note and the forwarded-message header lines. */
export function withoutForwardHeader(lines: readonly string[]): string[] {
  const marker = lines.findIndex((line) => FORWARD_MARKER.test(line));
  if (marker < 0) {
    return [...lines];
  }
  let start = marker + 1;
  while (
    start < lines.length &&
    (lines[start]?.trim() === "" || FORWARD_HEADER.test(lines[start] ?? ""))
  ) {
    start += 1;
  }
  return lines.slice(start).map((line) => line.replace(/^>\s?/, ""));
}

/** Cuts the footer: from the first footer line in the second half onward. */
export function withoutFooter(lines: readonly string[]): string[] {
  const half = Math.floor(lines.length / 2);
  const footer = lines.findIndex(
    (line, index) => index >= half && FOOTER_LINE.test(line),
  );
  return footer < 0 ? [...lines] : lines.slice(0, footer);
}

function redact(text: string): string {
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

export interface SanitizedEmail {
  readonly subject: string;
  readonly markdown: string;
}

export function sanitizeEmail(email: {
  readonly subject: string;
  readonly html: string | null;
  readonly text: string | null;
}): SanitizedEmail {
  const isHtml = Boolean(email.html?.trim());
  const body = isHtml
    ? htmlBody(email.html ?? "")
    : (email.text ?? "").replace(/\r\n?/g, "\n");
  const lines = withoutFooter(withoutForwardHeader(body.split("\n")));
  const cleaned = redact(
    lines
      .join("\n")
      .replace(BARE_URL, (url) => {
        const link = cleanLink(url);
        // A plain-text email's bare link becomes a Markdown link, the form
        // the event reader proposes as a candidate.
        return link && !isHtml ? `[${link}](${link})` : (link ?? "");
      })
      .replace(/\[([^\]]*)\]\(\s*\)/g, "$1")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
  const subject = cleanSubject(email.subject);
  const markdown = subject ? `# ${subject}\n\n${cleaned}` : cleaned;
  return { subject, markdown: markdown.slice(0, MAX_MARKDOWN_CHARS) };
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
      // Not a URL.
    }
  }
  return [...hosts];
}
