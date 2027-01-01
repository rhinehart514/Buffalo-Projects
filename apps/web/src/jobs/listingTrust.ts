import { PAY_PERIODS, type JobPay } from "@buffalo/schema";

import { displayHost } from "@/lib/displayHost";
import { DAY_MS } from "@/time/duration";
/**
 * Client-safe pieces of job trust signals: the "Always hiring" cutoff,
 * pay wording, and source wording. Server-only evidence lives in `trust.ts`.
 */

/** A posting older than this sits under "Always hiring", not the fresh list. */
const ALWAYS_HIRING_AFTER_DAYS = 180;

export function validTime(value: string | null | undefined): value is string {
  return Boolean(value) && !Number.isNaN(new Date(value as string).getTime());
}

export interface JobSourceConfirmation {
  /**
   * `current`: the job's source scanned cleanly in this snapshot's run and
   * still listed it. `last`: the run failed or was not attempted, so the job
   * was carried from an earlier scan.
   */
  readonly state: "current" | "last";
  /** When the source last showed the job. */
  readonly at: string;
  /** Who showed it: the employer, or the board that republished it. */
  readonly sourceName: string;
  /** True when the source is the employer's own site or hiring system. */
  readonly sourceIsEmployer: boolean;
  /** The source page that was scanned, for people to check themselves. */
  readonly sourceUrl: string | null;
}

/** "GEICO's", "Moog's", "43North's". */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}’` : `${name}’s`;
}

/** The apply action: the employer's own site, or the board that republished it. */
export function applyLabel(linkIsEmployer: boolean): string {
  return linkIsEmployer ? "Apply at employer ↗" : "Apply on job board ↗";
}

/** Where the source showed the job, as a reader would say it. */
export function confirmationPlace(confirmation: JobSourceConfirmation): string {
  return confirmation.sourceIsEmployer
    ? `${possessive(confirmation.sourceName)} site`
    : `${possessive(confirmation.sourceName)} job board`;
}

/**
 * Where the Apply button lands, named by the host its `/go/` redirect sends
 * people to: "careers.example.com", not the board the listing was found on.
 * Falls back to the source's name only when the link has no readable host.
 */
export function applyDestination(
  applyUrl: string,
  confirmation: JobSourceConfirmation,
): string {
  return displayHost(applyUrl) ?? confirmationPlace(confirmation);
}

/**
 * Follows pay shown in the employer's own words because it is not a rate
 * ("Salary Range: $4,500 per 3 credit hour course (employer’s wording)").
 */
const EMPLOYER_WORDING_NOTE = "(employer’s wording)";

export function inEmployerWording(text: string): string {
  return `${text} ${EMPLOYER_WORDING_NOTE}`;
}

export function isEmployerWording(text: string): boolean {
  return text.endsWith(EMPLOYER_WORDING_NOTE);
}

/** Names the period the employer posted when the amounts belong to another. */
export function postedAsNote(period: string): string {
  return `(posted as “per ${period}”)`;
}

const POSTED_AS_NOTE = /\(posted as “[^”]*”\)$/u;

/** The employer's words with the "employer’s wording" note taken off. */
export function withoutWordingNote(text: string): string {
  return isEmployerWording(text)
    ? text.slice(0, -EMPLOYER_WORDING_NOTE.length).trim()
    : text.trim();
}

/** Pay without either note this site adds after the employer's words. */
export function withoutPayNote(text: string): string {
  return withoutWordingNote(text).replace(POSTED_AS_NOTE, "").trim();
}

/** ISO 4217 codes this runtime can format; anything else is a misread. */
const CURRENCIES: ReadonlySet<string> = new Set(
  Intl.supportedValuesOf("currency"),
);

/** Pay amounts and their period, from the hiring system or the posting. */
export interface PayAmounts {
  readonly min: number | null;
  readonly max: number | null;
  readonly period: JobPay["period"] | "semester" | "unknown";
  /** Null, or a code that is not a currency, reads as US dollars. */
  readonly currency: string | null;
}

const moneyFormatters = new Map<string, Intl.NumberFormat>();

/**
 * Building a formatter costs far more than using one, and one page can write
 * thousands of amounts. Kept per real currency and precision, so the map is
 * bounded by `CURRENCIES`.
 */
function moneyFormatter(
  postedCurrency: string | null,
  digits: 0 | 2,
): Intl.NumberFormat {
  const currency =
    postedCurrency && CURRENCIES.has(postedCurrency) ? postedCurrency : "USD";
  const key = `${currency}:${digits}`;
  let money = moneyFormatters.get(key);
  if (!money) {
    money = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    moneyFormatters.set(key, money);
  }
  return money;
}

/**
 * Every pay amount on the site, in one wording: "$27.89–$30.29 an hour",
 * "$24–$28 an hour", "$74,193 a year". Cents show only when an amount has
 * them, and then on both ends: "$16.50–$18.00 an hour".
 */
export function formatPay(pay: PayAmounts): string {
  const amounts = [pay.min, pay.max].filter((value) => value !== null);
  const cents = amounts.some((value) => !Number.isInteger(value));
  const money = moneyFormatter(pay.currency, cents ? 2 : 0);
  const amount =
    pay.min !== null && pay.max !== null && pay.min !== pay.max
      ? `${money.format(pay.min)}–${money.format(pay.max)}`
      : money.format((pay.min ?? pay.max)!);
  return pay.period === "unknown"
    ? amount
    : `${amount} a${pay.period === "hour" ? "n" : ""} ${pay.period}`;
}

export type PayBound = "From" | "Up to";

/** `formatPay` for pay that states only one end: "Up to $45,000 a year". */
export function formatBoundedPay(
  pay: PayAmounts,
  bound: PayBound | null,
): string {
  if (bound === null) {
    return formatPay(pay);
  }
  const amount = bound === "From" ? (pay.min ?? pay.max) : (pay.max ?? pay.min);
  return `${bound} ${formatPay({ ...pay, min: amount, max: null })}`;
}

/** How a pay period reads in a short line: "$24.50–30/hr". */
export const PAY_UNITS = {
  hour: "/hr",
  day: "/day",
  week: "/wk",
  month: "/mo",
  year: "/yr",
} as const;

/** The parts of a line `formatBoundedPay` wrote, as text. */
interface FormattedPayParts {
  readonly bound: PayBound | null;
  /** Dollar figures as written, without the sign: "24.50". */
  readonly low: string;
  readonly high: string | null;
  readonly period: keyof typeof PAY_UNITS | null;
}

const FORMATTED_PAY =
  /^(?:(Up to|From) )?\$([\d,]+(?:\.\d+)?)(?:–\$([\d,]+(?:\.\d+)?))?(?: an? (hour|day|week|month|year))?$/u;

/**
 * Reads back a line `formatBoundedPay` wrote in dollars. Null for the
 * employer's own wording, which nothing may cut or reword as if it were ours.
 */
export function readFormattedPay(text: string): FormattedPayParts | null {
  const match = FORMATTED_PAY.exec(text.trim());
  if (!match) {
    return null;
  }
  const [, bound, low = "", high = null, period] = match;
  return {
    bound: bound === "From" || bound === "Up to" ? bound : null,
    low,
    high,
    period: PAY_PERIODS.find((each) => each === period) ?? null,
  };
}

/**
 * True when the employer's own posted date is more than 180 days before the
 * snapshot. Measured against the snapshot, not the reader's clock, so a
 * static page and its structured data agree.
 */
export function isAlwaysHiring(
  postedAt: string | null | undefined,
  asOf: string,
): boolean {
  if (!validTime(postedAt) || !validTime(asOf)) {
    return false;
  }
  return (
    new Date(asOf).getTime() - new Date(postedAt).getTime() >
    ALWAYS_HIRING_AFTER_DAYS * DAY_MS
  );
}
