/**
 * Client-safe pieces of job trust signals: grouping, the "Always hiring"
 * split, and wording. Server-only evidence lives in `trust.ts`.
 */

import type { JobPay } from "./schema";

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

export const PAY_NOT_POSTED = "Pay not posted by employer";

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

interface RequisitionFields {
  readonly employer: string;
  readonly title: string;
  readonly location: string | null;
}

export interface RequisitionGroup<T extends RequisitionFields> {
  readonly key: string;
  /** The first requisition's title, as published. */
  readonly title: string;
  readonly jobs: readonly T[];
}

function normalizeText(value: string | null): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Same employer, title, and location as a reader sees them. */
function requisitionKey(job: RequisitionFields): string {
  return [job.employer, job.title, job.location].map(normalizeText).join("|");
}

/**
 * Collapse requisitions a viewer cannot tell apart into one entry, keeping
 * the list's order (a group sits where its first member was).
 */
export function groupRequisitions<T extends RequisitionFields>(
  jobs: readonly T[],
): RequisitionGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const job of jobs) {
    const key = requisitionKey(job);
    const existing = groups.get(key);
    if (existing) {
      existing.push(job);
    } else {
      groups.set(key, [job]);
    }
  }
  return [...groups.entries()].map(([key, members]) => ({
    key,
    title: members[0]!.title,
    jobs: members,
  }));
}
