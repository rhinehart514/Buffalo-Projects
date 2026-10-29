/**
 * When the daily refresh freezes a monthly jobs edition. On any day of a
 * month, the previous month is due until its edition exists. It is frozen from
 * the snapshot the refresh starts from (the last one published), which must
 * have been generated in the last week of that month or the first days after
 * it. Any other snapshot describes a different time (a stalled refresh, or a
 * month that has moved on), so the edition is skipped and the freshness check
 * reports it missing.
 */

/** Days into the next month a snapshot may still stand for the month before. */
export const EDITION_GRACE_DAYS = 3;
/** Days before the month's end a snapshot may stand for the whole month. */
export const EDITION_LEAD_DAYS = 7;

export type MonthlyEditionDecision =
  | { readonly build: true; readonly edition: string }
  | {
      readonly build: false;
      readonly edition: string;
      readonly reason: string;
    };

/** `2026-11-01` -> `2026-10`; `2027-01-15` -> `2026-12`. */
export function previousMonth(day: string): string {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return month === 1
    ? `${year - 1}-12`
    : `${year}-${String(month - 1).padStart(2, "0")}`;
}

/** The calendar day in Buffalo for an instant. */
export function buffaloDay(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export function monthlyEditionDecision({
  today,
  published,
  snapshotGeneratedAt,
}: {
  /** Buffalo calendar day, YYYY-MM-DD. */
  readonly today: string;
  /** Editions already frozen, YYYY-MM. */
  readonly published: readonly string[];
  /** The `generatedAt` of the snapshot the edition would be frozen from. */
  readonly snapshotGeneratedAt: string;
}): MonthlyEditionDecision {
  const edition = previousMonth(today);
  if (published.includes(edition)) {
    return { build: false, edition, reason: "already published" };
  }
  const snapshotDay = buffaloDay(new Date(snapshotGeneratedAt));
  const nextMonth = today.slice(0, 7);
  const firstAllowed = new Date(`${nextMonth}-01T12:00:00Z`);
  firstAllowed.setUTCDate(firstAllowed.getUTCDate() - EDITION_LEAD_DAYS);
  const from = firstAllowed.toISOString().slice(0, 10);
  const through = `${nextMonth}-${String(EDITION_GRACE_DAYS).padStart(2, "0")}`;
  if (snapshotDay < from || snapshotDay > through) {
    return {
      build: false,
      edition,
      reason: `the snapshot is from ${snapshotDay}, outside ${from} to ${through}`,
    };
  }
  return { build: true, edition };
}
