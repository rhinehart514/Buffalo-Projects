import { type JobPay } from "@buffalo/schema";

import { canonicalTitle } from "../normalize";
import { employerPayRange } from "../payFactAdmission";
import { isPlausibleJobPay } from "../payPlausibility";
import type {
  EmploymentType,
  NormalizedLocation,
  PublishedJob,
} from "../schema";
import { employerStatedPay } from "../trust";

import type { AccuracyField, FieldError, JobAuditResult } from "./schema";
import {
  calendarDay,
  MIN_PAGE_DESCRIPTION,
  type ObservedPosting,
  type PayBand,
  type PayPeriod,
  type SourceObservation,
} from "./sourceRead";

import { jobKey } from "@/publicData/jobIds";
import { moneyCandidates } from "@/services/propose";
import { DAY_MS } from "@/time/duration";

/** What a published job shows, as the audit compares it. */
export interface ShownJob {
  jobId: string;
  sourceId: string;
  employer: string | null;
  title: string | null;
  url: string | null;
  location: NormalizedLocation;
  employmentType: EmploymentType;
  postedAt: string | null;
  /** The structured pay the listing holds (the page and Google read it). */
  pay: JobPay | null;
  /**
   * The pay text the job page shows, which may be the employer's own words
   * when the posted pay is not a rate; null for "No pay in this listing".
   */
  payText: string | null;
  hasDescription: boolean;
}

export function shownJob(
  job: PublishedJob,
  publishedDescriptionIds: ReadonlySet<string>,
): ShownJob {
  const jobId = jobKey(job);
  return {
    jobId,
    sourceId: job.sourceId,
    employer: job.employer,
    title: job.title,
    url: job.applicationUrl ?? job.url,
    location: job.location,
    employmentType: job.employmentType,
    postedAt: job.postedAt,
    pay: employerPayRange(job),
    payText: employerStatedPay(job),
    hasDescription:
      publishedDescriptionIds.has(jobId) || Boolean(job.description?.trim()),
  };
}

/** Posted dates further apart than this are an error; time zones move a day. */
const POSTED_DATE_TOLERANCE_DAYS = 2;
/** A source description shorter than this is a stub, not a missing description. */
const MIN_DESCRIPTION_CHARS = 200;

function sameTitle(shown: string | null, source: string): boolean {
  const left = canonicalTitle(shown);
  const right = canonicalTitle(source);
  if (!left || !right) {
    return false;
  }
  return left === right || left.includes(right) || right.includes(left);
}

function place(location: NormalizedLocation): string {
  return [location.display, location.original, location.city]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** Different only when both name a city and neither location mentions the other's. */
function differentPlace(
  shown: NormalizedLocation,
  source: NormalizedLocation,
): boolean {
  const shownCity = shown.city?.toLowerCase();
  const sourceCity = source.city?.toLowerCase();
  if (!shownCity || !sourceCity || shownCity === sourceCity) {
    return false;
  }
  return (
    !place(shown).includes(sourceCity) && !place(source).includes(shownCity)
  );
}

function dayGap(left: string, right: string): number {
  return Math.abs(Date.parse(left) - Date.parse(right)) / DAY_MS;
}

function money(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function payText(pay: JobPay): string {
  const amounts =
    pay.min !== null && pay.max !== null && pay.min !== pay.max
      ? `${money(pay.min)}-${money(pay.max)}`
      : money(pay.min ?? pay.max ?? 0);
  return `${amounts}/${pay.period}`;
}

function stated(amounts: readonly number[], value: number): boolean {
  return amounts.some(
    (amount) => Math.abs(amount - value) <= Math.max(0.5, value * 0.01),
  );
}

/**
 * Dollar amounts in pay text as shown: "$4,500 per 3 credit hour course" is
 * 4500, and Le Roy's "$50-55,000" is 50 and 55,000, as the source reads it.
 */
function shownAmounts(text: string): number[] {
  return moneyCandidates(text).flatMap((candidate) =>
    candidate.high === null ? [candidate.low] : [candidate.low, candidate.high],
  );
}

/**
 * On a page that lists several jobs, an amount we leave out may belong to
 * another job, so only an amount the page never states is an error.
 */
function sharedPagePayErrors(
  shownText: string | null,
  amounts: readonly number[],
): FieldError[] {
  return shownText === null ||
    shownAmounts(shownText).every((amount) => stated(amounts, amount))
    ? []
    : [
        {
          type: "pay-wrong",
          shown: shownText,
          source: amounts.map(money).join(", ") || "no pay stated",
        },
      ];
}

function payErrors(
  shown: JobPay | null,
  shownText: string | null,
  amounts: readonly number[] | null,
  bands: readonly PayBand[] = [],
  period: PayPeriod | null = null,
): FieldError[] {
  // A rate no employer posts ($0, "$62–$353.20 a year") is wrong whatever
  // the source says, and Google would read it.
  if (shown !== null && !isPlausibleJobPay(shown)) {
    return [
      {
        type: "pay-wrong",
        shown: payText(shown),
        source: "not a plausible rate",
      },
    ];
  }
  if (amounts === null) {
    return [];
  }
  const statedText =
    amounts.length > 0 ? amounts.map(money).join(", ") : "no pay stated";
  if (shown === null) {
    if (amounts.length === 0) {
      return [];
    }
    if (shownText === null) {
      return [
        { type: "pay-missing", shown: "no pay shown", source: statedText },
      ];
    }
    // Pay shown in the employer's words: every amount the source states
    // must be in it.
    const words = shownAmounts(shownText);
    return amounts.every((amount) => stated(words, amount))
      ? []
      : [{ type: "pay-wrong", shown: shownText, source: statedText }];
  }
  const wrong: FieldError[] = [
    { type: "pay-wrong", shown: payText(shown), source: statedText },
  ];
  // "$140 - $230 per 6 hr day" shown as $140-$230 an hour is wrong even
  // though every amount matches.
  if (period !== null && shown.period !== period) {
    return [
      {
        type: "pay-wrong",
        shown: payText(shown),
        source: `${statedText} per ${period}`,
      },
    ];
  }
  if (
    bands.length > 1 &&
    shown.min !== null &&
    shown.max !== null &&
    shown.min !== shown.max
  ) {
    // A posting with a band per location: the shown range is right when it
    // is one band, or the span from the lowest band to the highest.
    const span = {
      low: Math.min(...bands.map((band) => band.low)),
      high: Math.max(...bands.map((band) => band.high)),
    };
    const { min, max } = shown;
    return [...bands, span].some(
      (band) => stated([band.low], min) && stated([band.high], max),
    )
      ? []
      : wrong;
  }
  const values = [shown.min, shown.max].filter(
    (value): value is number => value !== null,
  );
  return values.every((value) => stated(amounts, value)) ? [] : wrong;
}

/**
 * The page has the amounts we show, but no words near them say they are pay:
 * Chipotle's posting is a bare "$17.65–$19.64" on its own line. That neither
 * confirms the pay nor contradicts it, so it goes unchecked.
 */
function payUnreadable(job: ShownJob, source: ObservedPosting): boolean {
  const shown = [job.pay?.min, job.pay?.max].filter(
    (value): value is number => typeof value === "number",
  );
  return (
    source.payAmounts?.length === 0 &&
    shown.length > 0 &&
    shown.every((value) => stated(source.amountsOnPage ?? [], value))
  );
}

/** Compares one published job with what its source says right now. */
export function classifyJob(
  job: ShownJob,
  observation: SourceObservation,
  /** The check's date, YYYY-MM-DD. */
  checkedOn: string,
): JobAuditResult {
  const identity = {
    jobId: job.jobId,
    sourceId: job.sourceId,
    employer: job.employer,
    title: job.title,
    url: job.url,
  };
  if (observation.kind === "unverifiable") {
    return {
      ...identity,
      verdict: "unverifiable",
      reason: observation.reason,
      detail: observation.detail,
    };
  }
  const checked: AccuracyField[] = ["open", "apply-link"];
  const errors: FieldError[] = [];
  if (observation.applyLinkBroken) {
    errors.push({
      type: "apply-link",
      shown: job.url ?? "no link",
      source: "apply link answers 404; the posting page is up",
    });
  }
  if (observation.kind === "closed") {
    errors.push({
      type: "closed",
      shown: "listed as open",
      source: observation.detail,
    });
    return { ...identity, verdict: "error", checked, errors };
  }

  const source = observation.posting;
  const [sourceTitle] = source.titles;
  if (sourceTitle !== undefined) {
    checked.push("title");
    if (!source.titles.some((title) => sameTitle(job.title, title))) {
      errors.push({
        type: "title",
        shown: job.title ?? "no title",
        source: sourceTitle,
      });
    }
  }
  if (source.location !== null) {
    checked.push("location");
    if (differentPlace(job.location, source.location)) {
      errors.push({
        type: "location",
        shown: job.location.display ?? "no location",
        source: source.location.display ?? source.location.city ?? "",
      });
    }
  }
  if (source.employmentType !== null) {
    checked.push("employment-type");
    if (job.employmentType !== source.employmentType) {
      errors.push({
        type: "employment-type",
        shown: job.employmentType,
        source: source.employmentType,
      });
    }
  }
  // Some hiring systems restamp a live posting with today's date; that says
  // nothing about when it was first posted.
  const restamped = source.postedOn === checkedOn;
  if (source.postedOn !== null && !restamped) {
    checked.push("posted-date");
    const shownDay = calendarDay(job.postedAt);
    if (
      shownDay === null ||
      dayGap(shownDay, source.postedOn) > POSTED_DATE_TOLERANCE_DAYS
    ) {
      errors.push({
        type: "posted-date",
        shown: shownDay ?? "no date",
        source: source.postedOn,
      });
    }
  }
  if (source.payAmounts !== null && !payUnreadable(job, source)) {
    checked.push("pay");
    errors.push(
      ...(source.sharedPage && job.pay === null
        ? sharedPagePayErrors(job.payText, source.payAmounts)
        : payErrors(
            job.pay,
            job.payText,
            source.payAmounts,
            source.payBands,
            source.payPeriod ?? null,
          )),
    );
  }
  if (source.descriptionChars !== null) {
    checked.push("description");
    const threshold =
      source.via === "page-text" ? MIN_PAGE_DESCRIPTION : MIN_DESCRIPTION_CHARS;
    if (!job.hasDescription && source.descriptionChars >= threshold) {
      errors.push({
        type: "description-missing",
        shown: "no description",
        source: `${source.descriptionChars} characters of description`,
      });
    }
  }
  return errors.length > 0
    ? { ...identity, verdict: "error", checked, errors }
    : { ...identity, verdict: "exact", checked };
}
