import type { JobPay } from "@buffalo/schema";
/**
 * Client-safe pieces of job trust signals: the "Always hiring" cutoff,
 * pay wording, and source wording. Server-only evidence lives in `trust.ts`.
 */

/** A posting older than this sits under "Always hiring", not the fresh list. */
const ALWAYS_HIRING_AFTER_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;

function validTime(value: string | null | undefined): value is string {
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
  try {
    const host = new URL(applyUrl).hostname.replace(/^www\./u, "");
    if (host) {
      return host;
    }
  } catch {
    // Not an absolute URL; name the source instead.
  }
  return confirmationPlace(confirmation);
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

/**
 * Every pay amount on the site, in one wording: "$27.89–$30.29 an hour",
 * "$74,193 a year". Hourly pay keeps its cents; other pay keeps cents only
 * when the source stated them.
 */
export function formatPay(pay: PayAmounts): string {
  const amounts = [pay.min, pay.max].filter((value) => value !== null);
  const cents =
    pay.period === "hour" || amounts.some((value) => !Number.isInteger(value));
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency:
      pay.currency && CURRENCIES.has(pay.currency) ? pay.currency : "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
  const amount =
    pay.min !== null && pay.max !== null && pay.min !== pay.max
      ? `${money.format(pay.min)}–${money.format(pay.max)}`
      : money.format((pay.min ?? pay.max)!);
  return pay.period === "unknown"
    ? amount
    : `${amount} a${pay.period === "hour" ? "n" : ""} ${pay.period}`;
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
