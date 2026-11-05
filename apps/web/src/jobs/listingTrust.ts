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

/** Where the source showed the job, as a reader would say it. */
export function confirmationPlace(confirmation: JobSourceConfirmation): string {
  return confirmation.sourceIsEmployer
    ? `${possessive(confirmation.sourceName)} site`
    : `${possessive(confirmation.sourceName)} job board`;
}

const MONEY = {
  hour: new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  other: new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }),
};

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

/** "$27.89–$30.29 an hour", "$74,193 a year". */
export function formatPay(pay: JobPay): string {
  const money = (value: number) =>
    pay.currency === "USD"
      ? (pay.period === "hour" ? MONEY.hour : MONEY.other).format(value)
      : `${value.toLocaleString("en-US")} ${pay.currency}`;
  const amount =
    pay.min !== null && pay.max !== null && pay.min !== pay.max
      ? `${money(pay.min)}–${money(pay.max)}`
      : money((pay.min ?? pay.max)!);
  return `${amount} a${pay.period === "hour" ? "n" : ""} ${pay.period}`;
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
