import {
  CollectorError,
  employmentTypeFromText,
  extractJsonLdJobPostingsWithEvidence,
  fetchGreenhousePostingWithMetadata,
  fetchTextWithStatus,
  fetchWorkdayPosting,
  postingFields,
  postingPageFacts,
  postingPageStatedFacts,
  ukgPostingFromHtml,
  type CollectorFetchOptions,
  type GreenhouseMetadataField,
} from "../collectors";
import { factsMarkdown, payCandidates } from "../descriptionFacts";
import { redirectedToListing } from "../liveness";
import { normalizeJobPosting } from "../normalize";
import type { EmploymentType, JobPosting, NormalizedLocation } from "../schema";
import { statedEmploymentType } from "../statedEmploymentType";
import type { RawJobPosting } from "../types";

import type { UnverifiableReason } from "./schema";

import { htmlToText } from "@/services/pageText";
import { moneyCandidates } from "@/services/propose";

/**
 * Reads one job's live source the way the collectors read it: the Workday
 * and Greenhouse APIs, the posting UKG embeds, JSON-LD, PeopleAdmin's
 * labeled fields, and, failing those, the page's visible text. A field the
 * source does not state, or this reader cannot see, is null and goes
 * unchecked; it is never an error.
 */

export type ClosedEvidence =
  | "http-404"
  | "http-410"
  | "redirected-to-listing"
  | "closed-notice"
  | "source-marked-closed";

export type ReadVia =
  | "workday-api"
  | "greenhouse-api"
  | "ukg-page"
  | "json-ld"
  | "peopleadmin-page"
  | "page-text";

export interface ObservedPosting {
  via: ReadVia;
  /** Every title the source gives the posting; empty when unreadable. */
  titles: string[];
  location: NormalizedLocation | null;
  employmentType: EmploymentType | null;
  /** YYYY-MM-DD. */
  postedOn: string | null;
  /** Pay amounts the source states; empty when it states none, null when unreadable. */
  payAmounts: number[] | null;
  /** Length of the source's description text; null when unreadable. */
  descriptionChars: number | null;
}

export type SourceObservation =
  | { kind: "unverifiable"; reason: UnverifiableReason; detail: string }
  | {
      kind: "closed";
      evidence: ClosedEvidence;
      detail: string;
      applyLinkBroken: boolean;
    }
  | { kind: "posting"; posting: ObservedPosting; applyLinkBroken: boolean };

/** Less visible text than this is a page that renders in the browser. */
export const MIN_PAGE_TEXT = 200;

/**
 * Wording hiring systems use on a posting that no longer takes applications.
 * "Open until the position is filled" is not a closed notice.
 */
const CLOSED_NOTICE =
  /\b(?<!until )(no longer accepting applications|(?:this|the) (?:job|position|posting|requisition|opportunity) (?:is no longer available|is closed|has (?:been filled|been closed|been removed|expired))|(?:job|position|posting) (?:is )?no longer (?:available|open|active)|this job has expired|the job you are (?:looking for|trying to apply for) (?:is no longer|has been|does not exist|no longer exists))/iu;

const PAY_WORDS =
  /\b(pay|salary|salaries|wages?|compensation|hourly|rate|range|stipend|annual(?:ly)?|per hour|per year|an hour|a year)\b|\/\s?(?:hr|hour|yr|year)\b/iu;
const NOT_PAY_WORDS =
  /\b(bonus|sign[- ]on|signing|tuition|reimburse\w*|401\s?\(?k|referral|relocation|billion|million|revenue|funding|raised|valuation|discount)\b/iu;

const SHORT_CONTEXT = 300;

/**
 * The words around an amount, within its line and, after it, its sentence:
 * West Herr's "Base Wage: $16.00 – $20.00/hr. Potential Compensation with
 * bonus …" is base pay, whatever the next sentence says.
 */
function surroundings(text: string, start: number, end: number): string {
  const before = text.slice(Math.max(0, start - 80), start);
  const line = text.slice(end, end + 40).split("\n")[0] ?? "";
  const sentenceEnd = /[.;!?](?:\s|$)/u.exec(line);
  const after = sentenceEnd ? line.slice(0, sentenceEnd.index + 1) : line;
  return `${before.slice(before.lastIndexOf("\n") + 1)}${text.slice(start, end)}${after}`;
}

/** Amounts a posting states as pay: dollar figures next to words about pay. */
export function statedPayAmounts(text: string): number[] {
  return payCandidates(text)
    .filter((candidate) => {
      const near = surroundings(text, candidate.start, candidate.end);
      // A short line's context carries the heading above it ("Salary:").
      const heading =
        candidate.context.length <= SHORT_CONTEXT ? candidate.context : "";
      return (
        (PAY_WORDS.test(near) || PAY_WORDS.test(heading)) &&
        !NOT_PAY_WORDS.test(near)
      );
    })
    .flatMap((candidate) =>
      candidate.high === null
        ? [candidate.low]
        : [candidate.low, candidate.high],
    );
}

/** "2026-09-17" from a date or timestamp; null when unparseable. */
export function calendarDay(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const direct = /^(\d{4}-\d{2}-\d{2})/u.exec(value)?.[1];
  if (direct) {
    return direct;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed)
    ? null
    : new Date(parsed).toISOString().slice(0, 10);
}

/** Placeholder ranges ("$1 - $1,000,000") state nothing. */
function plausibleRange(values: readonly number[]): number[] {
  if (values.length === 0) {
    return [];
  }
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low >= 5 && high / low <= 10 ? [...values] : [];
}

function observed(posting: JobPosting, via: ReadVia): ObservedPosting {
  const compensation = posting.compensation;
  const stated = plausibleRange(
    [compensation?.min, compensation?.max].filter(
      (value): value is number => value !== null && value !== undefined,
    ),
  );
  const markdown = posting.description
    ? factsMarkdown(posting.description)
    : null;
  return {
    via,
    titles: posting.title ? [posting.title] : [],
    location:
      posting.location.city || posting.location.display
        ? posting.location
        : null,
    employmentType:
      posting.employmentType === "unknown" ? null : posting.employmentType,
    postedOn: calendarDay(posting.postedAt),
    payAmounts:
      stated.length > 0
        ? stated
        : markdown === null
          ? null
          : statedPayAmounts(markdown),
    descriptionChars: markdown === null ? null : markdown.length,
  };
}

function fromRaw(raw: RawJobPosting, via: ReadVia): ObservedPosting {
  return observed(normalizeJobPosting(raw), via);
}

/**
 * The type the source's own words state, read from its raw text and not
 * from any collector's parsed fields: a collector that drops a field (the
 * Tops feed has no type field; 43North keeps only the board's) would
 * otherwise drop it here too, and the audit could never see it missing.
 */
function withRawStatedType(
  posting: ObservedPosting,
  title: string | null,
  rawText: string | null,
): ObservedPosting {
  if (posting.employmentType !== null) {
    return posting;
  }
  const stated = statedEmploymentType(title, rawText);
  return stated ? { ...posting, employmentType: stated.value } : posting;
}

/**
 * Greenhouse has no employment-type field; boards publish one as a custom
 * metadata field ("Employee Type: Full-time = 80-100hrs/bi-weekly"). Any
 * field named for a type, schedule or status counts, whatever the collector
 * maps.
 */
const TYPE_FIELD_NAME = /\b(?:type|schedule|status|time|hours)\b/iu;

function greenhouseRecordType(
  metadata: readonly GreenhouseMetadataField[],
): EmploymentType | null {
  for (const field of metadata) {
    const type = TYPE_FIELD_NAME.test(field.name)
      ? employmentTypeFromText(field.value)
      : null;
    if (type) {
      return type;
    }
  }
  return null;
}

/** The page's <title>, which often names the role and its schedule. */
function pageTitle(html: string): string | null {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/iu.exec(html)?.[1];
  return title ? title.replace(/\s+/gu, " ").trim() : null;
}

function failure(error: CollectorError): SourceObservation {
  if (error.code === "http" && error.status === 404) {
    return closed("http-404", "The source answered HTTP 404.");
  }
  if (error.code === "http" && error.status === 410) {
    return closed("http-410", "The source answered HTTP 410.");
  }
  if (error.code === "http" && (error.status === 401 || error.status === 403)) {
    return unverifiable("blocked", `The source answered HTTP ${error.status}.`);
  }
  if (error.code === "http" && error.status === 429) {
    return unverifiable("rate-limited", "The source kept answering HTTP 429.");
  }
  if (error.code === "unapproved_host") {
    return unverifiable("redirected-off-host", error.message);
  }
  return unverifiable("unreachable", error.message);
}

/** A thrown fetch failure as an observation. */
function caught(error: Error | string): SourceObservation {
  return error instanceof CollectorError
    ? failure(error)
    : unverifiable(
        "unreachable",
        error instanceof Error ? error.message : error,
      );
}

function closed(evidence: ClosedEvidence, detail: string): SourceObservation {
  return { kind: "closed", evidence, detail, applyLinkBroken: false };
}

function unverifiable(
  reason: UnverifiableReason,
  detail: string,
): SourceObservation {
  return { kind: "unverifiable", reason, detail };
}

function posting(observation: ObservedPosting): SourceObservation {
  return { kind: "posting", posting: observation, applyLinkBroken: false };
}

function blockedByApi(error: CollectorError): boolean {
  return (
    error.code === "http" && (error.status === 401 || error.status === 403)
  );
}

/**
 * The posting an API answers for; null to read the page instead, or
 * "blocked" when the API refused and the page should be tried.
 */
async function readApi(
  url: string,
  options: CollectorFetchOptions,
): Promise<SourceObservation | "blocked" | null> {
  const readers = [
    {
      via: "workday-api" as const,
      read: async (link: string, fetchOptions: CollectorFetchOptions) => {
        const raw = await fetchWorkdayPosting(link, fetchOptions);
        return raw ? { raw, rawType: null } : null;
      },
    },
    {
      via: "greenhouse-api" as const,
      read: async (link: string, fetchOptions: CollectorFetchOptions) => {
        const read = await fetchGreenhousePostingWithMetadata(
          link,
          fetchOptions,
        );
        return read
          ? { raw: read.posting, rawType: greenhouseRecordType(read.metadata) }
          : null;
      },
    },
  ];
  for (const { via, read } of readers) {
    try {
      const found = await read(url, options);
      if (found) {
        const observation = fromRaw(found.raw, via);
        return posting(
          found.rawType && observation.employmentType === null
            ? { ...observation, employmentType: found.rawType }
            : withRawStatedType(
                observation,
                found.raw.title ?? null,
                found.raw.description ?? null,
              ),
        );
      }
    } catch (error) {
      if (!(error instanceof CollectorError)) {
        return caught(error instanceof Error ? error : String(error));
      }
      // An API that refuses robots may still serve the page.
      return blockedByApi(error) ? "blocked" : failure(error);
    }
  }
  return null;
}

function peopleAdminPosting(html: string, text: string): ObservedPosting {
  const fields = postingFields(html);
  const stated = postingPageStatedFacts(html);
  const salary = stated.salary;
  return {
    via: "peopleadmin-page",
    titles: ["Position Title", "Local Title", "Budget Title"].flatMap(
      (label) => fields.get(label) ?? [],
    ),
    location: null,
    employmentType: postingPageFacts(html).employmentType ?? null,
    postedOn: stated.postedAt,
    // "$0.00" is an empty salary field: it states no pay.
    payAmounts: salary
      ? moneyCandidates(salary)
          .flatMap((candidate) =>
            candidate.high === null
              ? [candidate.low]
              : [candidate.low, candidate.high],
          )
          .filter((amount) => amount > 0)
      : statedPayAmounts(text),
    descriptionChars: text.length,
  };
}

function readPage(html: string, pageUrl: string): SourceObservation {
  const text = htmlToText(html);
  const title = pageTitle(html);
  const ukg = ukgPostingFromHtml(html, pageUrl);
  if (ukg) {
    return ukg.closed
      ? closed(
          "source-marked-closed",
          "The UKG board marks the opportunity closed.",
        )
      : posting(
          withRawStatedType(fromRaw(ukg.posting, "ukg-page"), title, text),
        );
  }
  if (CLOSED_NOTICE.test(text)) {
    return closed(
      "closed-notice",
      CLOSED_NOTICE.exec(text)?.[0] ?? "The page says the posting is closed.",
    );
  }
  const [jsonLd] = extractJsonLdJobPostingsWithEvidence(html, pageUrl).jobs;
  if (jsonLd) {
    return posting(withRawStatedType(fromRaw(jsonLd, "json-ld"), title, text));
  }
  if (/\/postings\/\d+/u.test(pageUrl) && postingFields(html).size >= 5) {
    return posting(
      withRawStatedType(peopleAdminPosting(html, text), title, text),
    );
  }
  if (text.length < MIN_PAGE_TEXT) {
    return unverifiable(
      "js-only",
      `The page serves ${text.length} characters of text and no structured posting.`,
    );
  }
  return posting({
    via: "page-text",
    titles: [],
    location: null,
    employmentType: statedEmploymentType(title, text)?.value ?? null,
    postedOn: null,
    payAmounts: statedPayAmounts(text),
    descriptionChars: text.length,
  });
}

async function readUrl(
  url: string,
  options: CollectorFetchOptions,
): Promise<SourceObservation> {
  const api = await readApi(url, options);
  if (api !== null && api !== "blocked") {
    return api;
  }
  let page: { text: string; url: string };
  try {
    page = await fetchTextWithStatus(url, {
      ...options,
      allowedHosts: [new URL(url).hostname],
      allowedHostRelation: "exact",
      headers: { Accept: "text/html, application/xhtml+xml" },
    });
  } catch (error) {
    return caught(error instanceof Error ? error : String(error));
  }
  if (redirectedToListing(url, page.url)) {
    return closed(
      "redirected-to-listing",
      `The posting redirected to ${page.url}.`,
    );
  }
  const read = readPage(page.text, page.url);
  return api === "blocked" &&
    read.kind === "unverifiable" &&
    read.reason === "js-only"
    ? unverifiable(
        "blocked",
        "The API answered HTTP 403 and the page renders in the browser.",
      )
    : read;
}

/**
 * Reads the job's apply link, and its posting URL when the apply link is
 * gone: a posting that is up behind a broken apply link is an apply-link
 * error, not a closed job.
 */
export async function readSource(
  job: { url: string | null; applicationUrl: string | null },
  options: CollectorFetchOptions,
): Promise<SourceObservation> {
  const primary = job.applicationUrl ?? job.url;
  if (!primary) {
    return unverifiable("no-url", "The listing has no source link.");
  }
  const first = await readUrl(primary, options);
  const gone =
    first.kind === "closed" &&
    (first.evidence === "http-404" || first.evidence === "http-410");
  if (!gone || !job.url || job.url === primary) {
    return first;
  }
  const fallback = await readUrl(job.url, options);
  return fallback.kind === "posting"
    ? { ...fallback, applyLinkBroken: true }
    : first;
}
