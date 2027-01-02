import { type JobPay } from "@buffalo/schema";

import { readAdpPosting } from "../collectors/adp";
import { applicantStackPageTitle } from "../collectors/applicantStack";
import {
  fetchGreenhousePostingWithMetadata,
  type GreenhouseMetadataField,
} from "../collectors/greenhouse";
import { employmentTypeFromText } from "../collectors/http";
import { readInforPosting } from "../collectors/infor";
import { extractJsonLdJobPostingsWithEvidence } from "../collectors/jsonld";
import {
  postingFields,
  postingPageFacts,
  postingPageStatedFacts,
} from "../collectors/peopleadmin";
import { phenomPostingFromHtml } from "../collectors/phenom";
import { recruitFrontStatedPay } from "../collectors/recruitfront";
import { ukgPostingFromHtml } from "../collectors/ukg";
import { fetchWorkdayPosting } from "../collectors/workday";
import { factsMarkdown, payCandidates } from "../descriptionFacts";
import { redirectedToListing } from "../liveness";
import { normalizeJobPosting } from "../normalize";
import { quotesNonBasePay } from "../payFactAdmission";
import type { EmploymentType, JobPosting, NormalizedLocation } from "../schema";
import { statedEmploymentType } from "../statedEmploymentType";
import type { RawJobPosting } from "../types";

import type { UnverifiableReason } from "./schema";

import {
  CollectorError,
  fetchTextWithStatus,
} from "@/lib/http/collectionTransport";
import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { htmlToText } from "@/services/pageText";
import { moneyCandidates } from "@/services/propose";

/**
 * Reads one job's live source the way the collectors read it: the Workday,
 * Greenhouse, Infor Landmark and ADP APIs, the posting UKG embeds, JSON-LD,
 * PeopleAdmin's and RecruitFront's labeled fields, and, failing those, the
 * page's visible text. A field the
 * source does not state, or this reader cannot see, is null and goes
 * unchecked; it is never an error.
 */

type ClosedEvidence =
  | "http-404"
  | "http-410"
  | "redirected-to-listing"
  | "closed-notice"
  | "source-marked-closed"
  /**
   * The board's list no longer has it. The list is what a drop came from, so
   * this never clears one (secondLook.ts).
   */
  | "off-the-list";

type ReadVia =
  | "workday-api"
  | "greenhouse-api"
  | "infor-api"
  | "adp-api"
  | "ukg-page"
  | "json-ld"
  | "peopleadmin-page"
  | "phenom-page"
  | "recruitfront-page"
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
  /**
   * The ranges the source states when it states more than one, as Motive's
   * Greenhouse posting does with a band per location; empty or absent otherwise.
   */
  payBands?: PayBand[];
  /**
   * The period a labeled pay field states ("$19.00 p/hr.", "$140 - $230 per
   * 6 hr day"); absent when the source states none or the reader does not
   * read one.
   */
  payPeriod?: PayPeriod | null;
  /**
   * Every dollar amount anywhere on the page, pay or not. An amount we show
   * that is here but that no pay words sit next to can't be judged either way.
   */
  amountsOnPage?: number[];
  /** Length of the source's description text; null when unreadable. */
  descriptionChars: number | null;
  /** The page lists other jobs too, so `payAmounts` may be another job's. */
  sharedPage?: boolean;
}

export type PayPeriod = JobPay["period"];

export interface PayBand {
  low: number;
  high: number;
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

/** Visible page text, chrome included, that clearly carries a description. */
export const MIN_PAGE_DESCRIPTION = 1_000;
/** Less visible text than this is a page that renders in the browser. */
export const MIN_PAGE_TEXT = 200;

/**
 * Wording hiring systems use on a posting that no longer takes applications.
 * "Open until the position is filled" is not a closed notice.
 */
const CLOSED_NOTICE =
  /\b(?<!until )(no longer accepting applications|(?:this|the) (?:job|position|posting|requisition|opportunity) (?:is no longer available|is closed|has (?:been filled|been closed|been removed|expired))|(?:job|position|posting) (?:is )?no longer (?:available|open|active)|this job has expired|the job you are (?:looking for|trying to apply for) (?:is no longer|has been|does not exist|no longer exists))/iu;

/** "/hr" also covers "p/hr." (West Seneca's "$19.00 p/hr."); "p/h" is its short form. */
const PAY_WORDS =
  /\b(pay|base|salary|salaries|wages?|compensation|hourly|rate|range|stipend|annual(?:ly)?|per (?:hour|hr|year|yr)|an hour|a year|p\/h)\b|\/\s?(?:hr|hour|yr|year)\b/iu;
const NOT_PAY_WORDS =
  /\b(bonus|sign[- ]on|signing|tuition|reimburse\w*|401\s?\(?k|referral|relocation|billion|million|revenue|funding|raised|valuation|discount)\b/iu;

const SHORT_CONTEXT = 300;

/** A field label: "Base Wage:", "Potential Compensation with bonus and/or commission:". */
const FIELD_LABEL = /\b[A-Z][A-Za-z/&' -]{1,60}:/gu;
const NEXT_FIELD_LABEL = new RegExp(FIELD_LABEL.source, "u");

/** As far after an amount as its own sentence is read. */
const WHOLE_SENTENCE = 120;

/**
 * The words around an amount: before it, back to its own field label on its
 * line; after it, up to the next field label or the end of its sentence.
 * West Herr's "Base Wage: $16.00 – $20.00/hr. Potential Compensation with
 * bonus …" and "Base Wage: $62,353.20- $62,400.00 Potential Compensation
 * with bonus …" (no period between the fields) are both base pay, and the
 * bonus range after them is not.
 */
function surroundings(
  text: string,
  start: number,
  end: number,
  reach = 40,
): string {
  const window = text.slice(Math.max(0, start - 80), start);
  const lineBefore = window.slice(window.lastIndexOf("\n") + 1);
  const ownLabel = [...lineBefore.matchAll(FIELD_LABEL)].at(-1)?.index;
  const before =
    ownLabel === undefined ? lineBefore : lineBefore.slice(ownLabel);
  const line = text.slice(end, end + WHOLE_SENTENCE).split("\n")[0] ?? "";
  const nextLabel = NEXT_FIELD_LABEL.exec(line)?.index;
  const field = (
    nextLabel === undefined ? line : line.slice(0, nextLabel)
  ).slice(0, reach);
  const sentenceEnd = /[.;!?](?:\s|$)/u.exec(field);
  const after = sentenceEnd ? field.slice(0, sentenceEnd.index + 1) : field;
  return `${before}${text.slice(start, end)}${after}`;
}

/** How far apart a list of pay bands' ranges may sit (a location line between). */
const MAX_BAND_GAP = 160;

/**
 * Amounts and ranges a posting states as pay: dollar figures next to words
 * about pay, and the ranges listed right after a pay range ("the
 * compensation ranges are: San Francisco $206,000—$258,000; New York
 * $198,000—$247,000; …"), which carry no pay words of their own.
 */
function statedPay(text: string): { low: number; high: number | null }[] {
  const kept: ReturnType<typeof payCandidates> = [];
  for (const candidate of payCandidates(text)) {
    // "earn between $47,000 to $75,000, including … commission" is not pay the
    // employer states, and the site doesn't show it as pay either.
    if (
      quotesNonBasePay(
        surroundings(text, candidate.start, candidate.end, WHOLE_SENTENCE),
      )
    ) {
      continue;
    }
    const near = surroundings(text, candidate.start, candidate.end);
    // A short line's context carries the heading above it ("Salary:").
    const heading =
      candidate.context.length <= SHORT_CONTEXT ? candidate.context : "";
    const previous = kept.at(-1);
    const between = previous ? text.slice(previous.end, candidate.start) : null;
    const nextBand =
      previous !== undefined &&
      between !== null &&
      previous.high !== null &&
      candidate.high !== null &&
      between.length <= MAX_BAND_GAP &&
      !/\$/u.test(between) &&
      !NOT_PAY_WORDS.test(between) &&
      candidate.low >= previous.low / 2 &&
      candidate.low <= previous.low * 2;
    if (
      nextBand ||
      ((PAY_WORDS.test(near) || PAY_WORDS.test(heading)) &&
        !NOT_PAY_WORDS.test(near))
    ) {
      kept.push(candidate);
    }
  }
  return kept;
}

/** Amounts a posting states as pay: dollar figures next to words about pay. */
export function statedPayAmounts(text: string): number[] {
  return statedPay(text).flatMap((candidate) =>
    candidate.high === null ? [candidate.low] : [candidate.low, candidate.high],
  );
}

/** The pay ranges a posting states, when it states more than one. */
function statedPayBands(text: string): PayBand[] {
  const bands = statedPay(text).flatMap((candidate) =>
    candidate.high === null
      ? []
      : [{ low: candidate.low, high: candidate.high }],
  );
  return bands.length > 1 ? bands : [];
}

/**
 * The one period a labeled pay field names: "per 6 hr day" is a day, "p/hr."
 * an hour. Null when it names none or more than one.
 */
export function statedPayPeriod(text: string): PayPeriod | null {
  const periods = new Set<PayPeriod>();
  const words = text.toLowerCase();
  if (
    /\bper\s+(?:\d+(?:\.\d+)?\s*(?:-\s*)?(?:hr|hour)s?\s+)?day\b|\/\s?day\b|\bdaily\b|\ba day\b/u.test(
      words,
    )
  ) {
    periods.add("day");
  }
  const withoutDay = words.replace(
    /\bper\s+\d+(?:\.\d+)?\s*(?:-\s*)?(?:hr|hour)s?\s+day\b/gu,
    "",
  );
  if (
    /\b(?:per|an|a)\s+(?:hour|hr)\b|\/\s?(?:hr|hour|h)\b|\bhourly\b/u.test(
      withoutDay,
    )
  ) {
    periods.add("hour");
  }
  if (/\b(?:per|a)\s+week\b|\/\s?(?:wk|week)\b|\bweekly\b/u.test(words)) {
    periods.add("week");
  }
  if (/\b(?:per|a)\s+month\b|\/\s?(?:mo|month)\b|\bmonthly\b/u.test(words)) {
    periods.add("month");
  }
  if (
    /\b(?:per|a)\s+(?:year|yr|annum)\b|\/\s?(?:yr|year)\b|\bannual(?:ly)?\b/u.test(
      words,
    )
  ) {
    periods.add("year");
  }
  return periods.size === 1 ? ([...periods][0] ?? null) : null;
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

function dollarAmounts(text: string): number[] {
  return moneyCandidates(text).flatMap(({ low, high }) =>
    high === null ? [low] : [low, high],
  );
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
  // A posting with a band per location states every band, not only the
  // first one its structured pay holds.
  const bands = markdown === null ? [] : statedPayBands(markdown);
  const banded = bands.flatMap((band) => [band.low, band.high]);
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
      banded.length > 0
        ? [...new Set([...stated, ...banded])]
        : stated.length > 0
          ? stated
          : markdown === null
            ? null
            : statedPayAmounts(markdown),
    payBands: bands,
    amountsOnPage: dollarAmounts(markdown ?? ""),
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
  if (
    error.code === "robots_disallowed" ||
    error.code === "robots_unavailable"
  ) {
    return unverifiable("robots-disallowed", error.message);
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
  const infor = await readInfor(url, options);
  if (infor !== null) {
    return infor;
  }
  const adp = await readAdp(url, options);
  if (adp !== null) {
    return adp;
  }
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

/**
 * Kaleida Health's and Catholic Health's Infor Landmark boards render in the
 * browser; the posting form's JSON read is the source. A board that answers
 * the record does not exist has taken the posting down.
 */
async function readInfor(
  url: string,
  options: CollectorFetchOptions,
): Promise<SourceObservation | null> {
  try {
    const read = await readInforPosting(url, options);
    if (read === null) {
      return null;
    }
    if (read.status === "missing") {
      return closed(
        "source-marked-closed",
        `The Infor board answered: ${read.message}`,
      );
    }
    return posting(
      withRawStatedType(
        fromRaw(read.posting, "infor-api"),
        read.posting.title ?? null,
        read.posting.description ?? null,
      ),
    );
  } catch (error) {
    // The page is an Angular client: there is nothing else to read.
    return caught(error instanceof Error ? error : String(error));
  }
}

/** An ADP board renders in the browser; its own JSON is the source. */
async function readAdp(
  url: string,
  options: CollectorFetchOptions,
): Promise<SourceObservation | null> {
  try {
    const read = await readAdpPosting(url, options);
    if (read === null) {
      return null;
    }
    if (read === "missing") {
      return closed(
        "off-the-list",
        "The ADP board no longer lists the posting.",
      );
    }
    return posting(
      withRawStatedType(
        fromRaw(read, "adp-api"),
        read.title ?? null,
        read.description ?? null,
      ),
    );
  } catch (error) {
    return caught(error instanceof Error ? error : String(error));
  }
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

/** A page's definition-list fields: `<dt>Salary/Pay Scale</dt><dd>$21.50 per hour</dd>`. */
function definitionFields(html: string): Map<string, string> {
  const fields = new Map<string, string>();
  for (const match of html.matchAll(
    /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gu,
  )) {
    const label = htmlToText(match[1] ?? "")
      .replace(/\s+/gu, " ")
      .trim();
    const value = htmlToText(match[2] ?? "")
      .replace(/\s+/gu, " ")
      .trim();
    if (label && value && !fields.has(label)) {
      fields.set(label, value);
    }
  }
  return fields;
}

const RECRUITFRONT_POSTING =
  /^https:\/\/[a-z0-9-]+\.recruitfront\.com\/JobPosting(?:\.aspx)?\?/iu;

/**
 * A RecruitFront posting page: its JSON-LD carries the title, district,
 * place and posted date but not the pay, which the page states in a labeled
 * "Salary/Pay Scale" field (the board's pay-scale column, in the same words).
 * When that field is missing or has no dollar amount (Cleveland Hill's bare
 * "16.80"), the description may still state pay ("RATE OF PAY: $16.80",
 * "Hourly Rate: $21.36").
 */
function recruitFrontPosting(
  html: string,
  text: string,
  jsonLd: ObservedPosting | null,
): ObservedPosting {
  const fields = definitionFields(html);
  const pay = recruitFrontStatedPay(fields.get("Salary/Pay Scale") ?? null);
  const base = {
    via: "recruitfront-page" as const,
    titles: [
      ...new Set([
        ...["Position Title", "Civil Service Title"].flatMap(
          (label) => fields.get(label) ?? [],
        ),
        ...(jsonLd?.titles ?? []),
      ]),
    ],
    location: jsonLd?.location ?? null,
    employmentType: jsonLd?.employmentType ?? null,
    postedOn: jsonLd?.postedOn ?? null,
    descriptionChars: jsonLd?.descriptionChars ?? text.length,
  };
  if (pay === null) {
    return {
      ...base,
      payAmounts: jsonLd?.payAmounts?.length
        ? jsonLd.payAmounts
        : statedPayAmounts(text),
      payBands: jsonLd?.payBands ?? [],
      payPeriod: null,
    };
  }
  // The field may be the span of the bands the description lists (Sweet
  // Home's "$18,828.80 - $46,483.60" over a master's and a bachelor's
  // schedule); a shown band is as right as the span.
  const candidates = moneyCandidates(pay).filter(
    (candidate) => candidate.low > 0,
  );
  const fieldBands = candidates.flatMap((candidate) =>
    candidate.high === null
      ? []
      : [{ low: candidate.low, high: candidate.high }],
  );
  const bands = [...fieldBands, ...(jsonLd?.payBands ?? [])].filter(
    (band, index, all) =>
      all.findIndex(
        (other) => other.low === band.low && other.high === band.high,
      ) === index,
  );
  return {
    ...base,
    payAmounts: [
      ...new Set([
        ...candidates.flatMap((candidate) =>
          candidate.high === null
            ? [candidate.low]
            : [candidate.low, candidate.high],
        ),
        ...(jsonLd?.payAmounts ?? []),
      ]),
    ],
    payBands: bands.length > 1 ? bands : [],
    payPeriod: statedPayPeriod(pay),
  };
}

/**
 * The page's visible text. ASP.NET WebForms pages (RecruitFront) wrap the
 * whole page in one `<form>`, which the shared reader drops as noise; when
 * that leaves next to nothing, the form's contents are the page.
 */
function visiblePageText(page: string): string {
  // Blocks with no space between them run together ("$19.64WHO WE ARE"), and
  // the amount is then read wrong.
  const html = page.replace(
    /<(?:\/?(?:p|div|li|ul|ol|h[1-6]|tr|td|th|dt|dd|section)|br)\b/giu,
    " $&",
  );
  const text = htmlToText(html);
  return text.length >= MIN_PAGE_TEXT
    ? text
    : htmlToText(html.replace(/<\/?form\b[^>]*>/giu, ""));
}

/**
 * A Phenom posting page that found its job. Every such page also carries a
 * hidden "the job you are trying to apply for has been filled" block (CVS and
 * Excellus, 12/25/2026); a filled posting there answers 410.
 */
const PHENOM_LISTED = /"jobDetail":\{"status":200,"hits":[1-9]/u;

const APPLICANTSTACK_POSTING =
  /^https:\/\/[a-z0-9-]+\.applicantstack\.com\/x\/detail\//iu;

/** Eightfold's JSON-LD says FULL_TIME on every posting, a barista's included. */
const EIGHTFOLD_POSTING = /\/careers\/job\/\d+/u;

function readPage(html: string, pageUrl: string): SourceObservation {
  const read = readPageFields(html, pageUrl);
  if (read.kind !== "posting") {
    return read;
  }
  return {
    ...read,
    posting: {
      ...read.posting,
      amountsOnPage: [
        ...dollarAmounts(visiblePageText(html)),
        ...(read.posting.amountsOnPage ?? []),
      ],
    },
  };
}

function readPageFields(html: string, pageUrl: string): SourceObservation {
  // A PDF served without a .pdf address.
  if (html.trimStart().startsWith("%PDF-")) {
    return unverifiable("document", "The posting is a PDF.");
  }
  const text = visiblePageText(html);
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
  if (!PHENOM_LISTED.test(html) && CLOSED_NOTICE.test(text)) {
    return closed(
      "closed-notice",
      CLOSED_NOTICE.exec(text)?.[0] ?? "The page says the posting is closed.",
    );
  }
  const phenom = PHENOM_LISTED.test(html) ? phenomPostingFromHtml(html) : null;
  if (phenom) {
    const [place] = extractJsonLdJobPostingsWithEvidence(html, pageUrl).jobs;
    return posting(
      withRawStatedType(
        fromRaw({ ...place, ...phenom }, "phenom-page"),
        phenom.title ?? title,
        phenom.description ?? null,
      ),
    );
  }
  const [jsonLd] = extractJsonLdJobPostingsWithEvidence(html, pageUrl).jobs;
  if (
    RECRUITFRONT_POSTING.test(pageUrl) &&
    /<dt[^>]*>\s*Position Title/u.test(html)
  ) {
    return posting(
      withRawStatedType(
        recruitFrontPosting(
          html,
          text,
          jsonLd ? fromRaw(jsonLd, "json-ld") : null,
        ),
        title,
        text,
      ),
    );
  }
  if (jsonLd) {
    // An ApplicantStack posting's JobPosting can keep an older title than the
    // one its page shows.
    const shown = APPLICANTSTACK_POSTING.test(pageUrl)
      ? applicantStackPageTitle(html)
      : null;
    const raw = {
      ...jsonLd,
      title: shown ?? jsonLd.title,
      employmentType: EIGHTFOLD_POSTING.test(pageUrl)
        ? null
        : jsonLd.employmentType,
    };
    return posting(withRawStatedType(fromRaw(raw, "json-ld"), title, text));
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
  // An employer's page that lists every job in full (careersPage.ts puts the
  // job's id on its address): only what holds for the whole page is read.
  if (new URL(pageUrl).searchParams.has("opening")) {
    return posting({
      via: "page-text",
      titles: [],
      location: null,
      employmentType: null,
      postedOn: null,
      payAmounts: statedPayAmounts(text),
      descriptionChars: null,
      sharedPage: true,
    });
  }
  const bands = statedPayBands(text);
  const amounts = statedPayAmounts(text);
  return posting({
    via: "page-text",
    titles: [],
    location: null,
    employmentType: statedEmploymentType(title, text)?.value ?? null,
    postedOn: null,
    // A page this short is a frame around a posting drawn in the browser; it
    // can't show that the employer states no pay.
    payAmounts:
      amounts.length === 0 && text.length < MIN_PAGE_DESCRIPTION
        ? null
        : amounts,
    payBands: bands,
    descriptionChars: text.length,
  });
}

const DOCUMENT_PATH = /\.(?:pdf|docx?|rtf|odt)$/iu;

async function readUrl(
  url: string,
  options: CollectorFetchOptions,
): Promise<SourceObservation> {
  const api = await readApi(url, options);
  if (api !== null && api !== "blocked") {
    return api;
  }
  if (DOCUMENT_PATH.test(new URL(url).pathname)) {
    return unverifiable("document", "The posting is a PDF or Word file.");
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
