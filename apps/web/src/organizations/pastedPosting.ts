import "server-only";

import {
  defaultTreeAdapter,
  parse,
  type DefaultTreeAdapterTypes,
} from "parse5";

import { extractJsonLdJobPostingsWithEvidence } from "@/jobs/collectors/jsonld";
import { normalizeCompensation, normalizeLocation } from "@/jobs/normalize";
import { quotesNonBasePay } from "@/jobs/payFactAdmission";
import { fetchPublic } from "@/lib/http/publicFetch";
import { readRemoteResponseText } from "@/lib/http/responseBody";
import { defaultRobotsGuard } from "@/lib/http/robots";
import { OFFERING_DESCRIPTION_MAX } from "@/organizationRecord/offeringContracts";
import type {
  PastedPosting,
  PostingRead,
  ReadField,
} from "@/organizations/employerPostContracts";
import { payText, readPay, tidyLink } from "@/organizations/offeringInput";
import { findWnyMunicipality } from "@/places/wnyMunicipalities";
import { moneyCandidates } from "@/services/propose";

/**
 * Reads a job an employer pastes, a link or the words themselves, into the
 * fields of a posting. Every value carries the exact text it came from. A
 * field the posting does not plainly state once is left empty for the person
 * to fill: nothing here is guessed, and nothing is stored.
 */

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu;
const PHONE =
  /(?<![\d$])(?:\+?1[ .-]?)?(?:\(\d{3}\)\s?|\d{3}[ .-])\d{3}[ .-]\d{4}(?!\d)/gu;
const LINK = /https?:\/\/[^\s<>")\]]+/giu;
const APPLY_LINE = /\b(?:apply|applications?|resumes?|résumés?|cv)\b/iu;
const CALL_LINE = /\b(?:apply|call|text|phone|contact|resumes?|résumés?)\b/iu;

/** Lines that head a posting without naming the job. */
const HEADING_ONLY =
  /^(?:(?:we(?:['’]re| are) )?(?:now )?hiring|help wanted|(?:current |open )?job (?:description|posting|opening|opportunitie|summary|detail)s?|(?:current |job )?openings|(?:open|available) positions|employment(?: opportunities)?|search jobs|join (?:our|the) team|careers?|apply now|overview|summary|about (?:us|the (?:job|role|position)))[!.:]*$/iu;
/** A board's heading: a closed posting's link often lands on the whole board. */
const BOARD_HEADING =
  /^(?:(?:current|open|all|our|available|job)\s+)+(?:openings|jobs|positions|roles|opportunities|vacancies)\s+(?:at|with|in|for)\b/iu;
const TITLE_LABEL =
  /^(?:job title|position(?: title)?|title|role)\s*[:–-]\s*/iu;
const HIRING_LEAD =
  /^(?:we(?:['’]re| are) )?(?:now |currently )?(?:hiring|looking for|seeking)\s*[:–-]?\s*(?:an? )?/iu;
const EMPLOYER_LABEL =
  /^(?:company(?: name)?|employer|business|organization)\s*[:–-]\s*/iu;

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

function linesOf(text: string): string[] {
  return text
    .split(/\r?\n/u)
    .map((line) => line.replace(/\s+/gu, " ").trim())
    .filter(Boolean);
}

function lineAt(text: string, index: number): string {
  const start = text.lastIndexOf("\n", index - 1) + 1;
  const end = text.indexOf("\n", index);
  return text
    .slice(start, end === -1 ? undefined : end)
    .replace(/\s+/gu, " ")
    .trim();
}

function labeled(lines: readonly string[], label: RegExp): ReadField | null {
  const found = lines.filter((line) => label.test(line));
  const value = found[0]?.replace(label, "").trim();
  return found.length === 1 && value && value.length <= 160
    ? { value, quote: found[0]! }
    : null;
}

function readTitle(lines: readonly string[]): {
  title: ReadField | null;
  employer: ReadField | null;
} {
  const named = labeled(lines, TITLE_LABEL);
  if (named) {
    return { title: named, employer: null };
  }
  const first = lines.find((line) => !HEADING_ONLY.test(line));
  const said = first
    ?.replace(HIRING_LEAD, "")
    .replace(/[.!]+$/u, "")
    .trim();
  if (
    !first ||
    !said ||
    said.length > 90 ||
    said.split(" ").length > 12 ||
    /[$@?]|https?:|[.!]\s/u.test(said) ||
    !/\p{L}/u.test(said)
  ) {
    return { title: null, employer: null };
  }
  // "Line cook at Dusty's Diner" names both.
  const both = /^(.{3,60}?) at (?=[\p{Lu}\d])(.{2,80})$/u.exec(said);
  return both?.[1] && both[2]
    ? {
        title: { value: both[1], quote: first },
        employer: { value: both[2], quote: first },
      }
    : { title: { value: said, quote: first }, employer: null };
}

const HOURLY =
  /^\s*(?:USD\s*)?(?:\/|per |an? |-)?\s*(?:hours?|hr|hourly|h)\b/iu;
const YEARLY =
  /^\s*(?:USD\s*)?(?:\/|per |an? )?\s*(?:years?|yr|yearly|annually|annual|annum|salary)\b/iu;

/** Wages a law or a policy sets, not what this job pays. */
const NOT_THIS_JOB = /\bminimum wage\b|\bregulatory\b/iu;

/** The unit a line names for its one figure: "Hourly rate: $18 - $20". */
function lineUnit(line: string): "hour" | "year" | null {
  if ((line.match(/\$/gu) ?? []).length > 2) {
    return null;
  }
  const hourly = /\b(?:hourly|per hour)\b/iu.test(line);
  const yearly = /\b(?:annual|annually|yearly|per year)\b/iu.test(line);
  return hourly === yearly ? null : hourly ? "hour" : "year";
}

function plausible(amount: number, unit: "hour" | "year"): boolean {
  return unit === "hour"
    ? amount >= 7 && amount <= 500
    : amount >= 10_000 && amount <= 1_000_000;
}

function readPayFrom(text: string): ReadField | null {
  const found = new Map<string, string>();
  for (const money of moneyCandidates(text)) {
    const line = lineAt(text, money.start);
    const after = text.slice(money.end, money.end + 24);
    const inside = text.slice(money.start, money.end);
    const unit =
      HOURLY.test(after) || /\/\s*(?:hour|hr)|per (?:hour|hr)/iu.test(inside)
        ? "hour"
        : YEARLY.test(after) ||
            /\/\s*(?:year|yr)|per (?:year|yr)/iu.test(inside)
          ? "year"
          : lineUnit(line);
    if (
      !unit ||
      quotesNonBasePay(line) ||
      NOT_THIS_JOB.test(line) ||
      !plausible(money.low, unit) ||
      (money.high !== null && !plausible(money.high, unit))
    ) {
      continue;
    }
    const said = payText({
      low: String(money.low),
      high: money.high === null ? "" : String(money.high),
      unit,
    });
    if (!said) {
      continue;
    }
    const before = text.slice(Math.max(0, money.start - 16), money.start);
    const lead = /\bup to\s*$/iu.test(before)
      ? "Up to "
      : money.high === null &&
          /\b(?:from|starting(?: at)?|starts at)\s*$/iu.test(before)
        ? "From "
        : "";
    found.set(`${lead}${said}`, line);
  }
  const [only] = found;
  return found.size === 1 && only
    ? { value: only[0], quote: clip(only[1], 160) }
    : null;
}

function readPlace(text: string, lines: readonly string[]): ReadField | null {
  const found = new Map<string, string>();
  for (const match of text.matchAll(/,\s*(?:NY|N\.Y\.|New York)\b/gu)) {
    const words = text
      .slice(Math.max(0, match.index - 40), match.index)
      .split(/[\n,|•·:()]/u)
      .at(-1)!
      .trim()
      .split(/\s+/u);
    const town = [3, 2, 1]
      .map((count) => findWnyMunicipality(words.slice(-count).join(" ")))
      .find((municipality) => municipality !== null);
    if (town) {
      found.set(`${town.name}, NY`, lineAt(text, match.index));
    }
  }
  const [only] = found;
  if (found.size === 1 && only) {
    return { value: only[0], quote: clip(only[1], 160) };
  }
  const remote = lines.find((line) =>
    /^(?:location|work location)\s*[:–-]\s*(?:fully )?remote\b/iu.test(line),
  );
  return found.size === 0 && remote ? { value: "Remote", quote: remote } : null;
}

/** The only match in the text, or the only one on a line that says to use it. */
function oneContact(
  text: string,
  pattern: RegExp,
  line: RegExp,
  needsLine: boolean,
): ReadField | null {
  const all = new Map<string, string>();
  const told = new Map<string, string>();
  for (const match of text.matchAll(pattern)) {
    const value = match[0].replace(/[.,;:]+$/u, "");
    const quote = lineAt(text, match.index);
    all.set(value, quote);
    if (line.test(quote.replace(value, ""))) {
      told.set(value, quote);
    }
  }
  const from = told.size > 0 || needsLine ? told : all;
  const [only] = from;
  return from.size === 1 && only
    ? { value: only[0], quote: clip(only[1], 160) }
    : null;
}

function readApplyFrom(text: string): ReadField | null {
  return (
    oneContact(text, LINK, APPLY_LINE, true) ??
    oneContact(text, EMAIL, APPLY_LINE, false) ??
    oneContact(text, PHONE, CALL_LINE, true)
  );
}

/** The posting's own words, cut at a line when it is longer than we keep. */
function descriptionOf(text: string): string {
  const tidy = text
    .replace(/\r\n?/gu, "\n")
    .replace(/[^\S\n]+/gu, " ")
    .replace(/ ?\n ?/gu, "\n")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
  if (tidy.length <= OFFERING_DESCRIPTION_MAX) {
    return tidy;
  }
  const cut = tidy.slice(0, OFFERING_DESCRIPTION_MAX);
  const line = cut.lastIndexOf("\n");
  return (
    line > OFFERING_DESCRIPTION_MAX / 2 ? cut.slice(0, line) : cut
  ).trim();
}

/** A posting pasted as words. */
export function readPostingText(text: string): PostingRead {
  const lines = linesOf(text);
  const { title, employer } = readTitle(lines);
  return {
    title,
    employer: labeled(lines, EMPLOYER_LABEL) ?? employer,
    pay: readPayFrom(text),
    location: readPlace(text, lines),
    apply: readApplyFrom(text),
    description: descriptionOf(text),
  };
}

type HtmlNode = DefaultTreeAdapterTypes.Node;
type HtmlElement = DefaultTreeAdapterTypes.Element;

const NOISE: ReadonlySet<string> = new Set(
  "script style noscript svg iframe nav header footer form".split(" "),
);
const BLOCKS: ReadonlySet<string> = new Set(
  "p div li ul ol h1 h2 h3 h4 h5 h6 section article tr dt dd table".split(" "),
);

/** Every element under `node` with this tag, in page order. */
function elementsNamed(node: HtmlNode, tag: string): HtmlElement[] {
  if (!("childNodes" in node)) {
    return [];
  }
  return node.childNodes.flatMap((child) =>
    defaultTreeAdapter.isElementNode(child) && child.tagName === tag
      ? [child, ...elementsNamed(child, tag)]
      : elementsNamed(child, tag),
  );
}

function allText(node: HtmlNode): string {
  if (defaultTreeAdapter.isTextNode(node)) {
    return node.value;
  }
  return "childNodes" in node ? node.childNodes.map(allText).join("") : "";
}

/** What a reader sees: no menus or scripts, a line break wherever one shows. */
function shownText(node: HtmlNode): string {
  if (!defaultTreeAdapter.isElementNode(node)) {
    return defaultTreeAdapter.isTextNode(node) ? node.value : "";
  }
  if (
    NOISE.has(node.tagName) ||
    node.attrs.some(
      ({ name, value }) => name === "aria-hidden" && value === "true",
    )
  ) {
    return "";
  }
  if (node.tagName === "br") {
    return "\n";
  }
  const inside = node.childNodes.map(shownText).join("");
  return BLOCKS.has(node.tagName)
    ? `\n${node.tagName === "li" ? "• " : ""}${inside}\n`
    : inside;
}

/**
 * Page text with its line breaks kept, so a line still reads as one. parse5
 * reads it, not jsdom: this runs on a request, where jsdom cannot load.
 */
function blockText(html: string): string {
  const page = parse(html);
  const [root] = [
    ...elementsNamed(page, "main"),
    ...elementsNamed(page, "body"),
  ];
  return descriptionOf(root ? shownText(root) : "");
}

/** Less text than this is a shell that a script fills in later. */
const LEAST_PAGE_TEXT = 80;

/** The page a pasted link opens. `url` is where people will apply. */
export function readPostingPage(html: string, url: string): PastedPosting {
  const apply: ReadField = { value: url, quote: url };
  const listed = extractJsonLdJobPostingsWithEvidence(html, url).jobs;
  const titles = new Set(listed.map((job) => job.title));
  if (titles.size > 1) {
    return { status: "unread", why: "several" };
  }
  const job = listed[0];
  if (job?.title) {
    const description = blockText(job.description ?? "");
    const said = readPostingText(description);
    const place = normalizeLocation(job.location);
    const town = place.city ? findWnyMunicipality(place.city) : null;
    const stated = normalizeCompensation(job.compensation ?? job.pay ?? null);
    const pay =
      stated && (stated.period === "hour" || stated.period === "year")
        ? payText({
            low: String(stated.min ?? stated.max ?? ""),
            high: String(stated.max ?? ""),
            unit: stated.period,
          })
        : null;
    return {
      status: "read",
      posting: {
        title: { value: job.title, quote: job.title },
        employer: job.employer
          ? { value: job.employer, quote: job.employer }
          : null,
        pay: pay && readPay(pay) ? { value: pay, quote: pay } : said.pay,
        location: town
          ? {
              value: `${town.name}, NY`,
              quote: place.original ?? `${town.name}, NY`,
            }
          : said.location,
        apply,
        description,
      },
    };
  }
  const headings = elementsNamed(parse(html), "h1")
    .map((node) => allText(node).replace(/\s+/gu, " ").trim())
    .filter((text) => text && text.length <= 90 && !HEADING_ONLY.test(text));
  const [heading] = headings;
  if (heading && BOARD_HEADING.test(heading)) {
    return { status: "unread", why: "several" };
  }
  const text = blockText(html);
  // With no one heading, what we hold is the page's furniture, not a posting.
  if (headings.length !== 1 || !heading || text.length < LEAST_PAGE_TEXT) {
    return { status: "unread", why: "empty" };
  }
  const read = readPostingText(text);
  return {
    status: "read",
    posting: {
      ...read,
      title: { value: heading, quote: heading },
      // A page's first line is its layout, not who is hiring.
      employer: labeled(linesOf(text), EMPLOYER_LABEL),
      apply,
    },
  };
}

const USER_AGENT =
  "BuffaloProjectsRead/1.0 (+https://buffaloprojects.com/employers)";
const FETCH_TIMEOUT_MS = 8_000;
const MAX_PAGE_BYTES = 3_000_000;

const robots = defaultRobotsGuard(async (url, init) => {
  const response = await fetchPublic(url, init ?? {});
  if (!response) {
    throw new Error("robots_unavailable");
  }
  return response;
});

async function readLink(url: string): Promise<PastedPosting> {
  try {
    if (!(await robots.check(url, USER_AGENT)).allowed) {
      return { status: "unread", why: "blocked" };
    }
    const response = await fetchPublic(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response?.ok) {
      return { status: "unread", why: "blocked" };
    }
    const html = await readRemoteResponseText(response, MAX_PAGE_BYTES);
    return html
      ? readPostingPage(html, url)
      : { status: "unread", why: "empty" };
  } catch {
    return { status: "unread", why: "blocked" };
  }
}

/** What someone pasted: one link, or a posting in words. */
export async function readPasted(pasted: string): Promise<PastedPosting> {
  const text = pasted.trim();
  const link = /\s/u.test(text) || text.includes("@") ? null : tidyLink(text);
  return link
    ? readLink(link)
    : { status: "read", posting: readPostingText(text) };
}
