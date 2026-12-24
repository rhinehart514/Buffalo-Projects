import type { JobHistory, JobHistoryRecord } from "@/jobs/history/jobHistory";
import {
  jobTrends,
  type DailyJobActivity,
  type DateRange,
} from "@/jobs/history/jobTrends";
import {
  medianDaysListed,
  type DaysListed,
} from "@/jobs/history/listingTenure";
import { organizationIdentity } from "@/publicData/identity";
import { todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/** Postings opened and closed over one trailing window of the job history. */
export interface OrganizationChangeWindow {
  readonly days: number;
  /** Buffalo calendar dates, both inclusive. */
  readonly from: string;
  readonly to: string;
  /** Postings listed for the first time, plus reopenings. */
  readonly opened: number;
  /** Of `opened`, postings listed again after being removed. */
  readonly reopened: number;
  /** Postings the employer's source stopped listing. */
  readonly closed: number;
}

/** One day on which something opened or closed. */
export interface OrganizationChangeDay {
  readonly date: string;
  readonly opened: number;
  readonly closed: number;
}

export interface OrganizationChanges {
  /** The newest snapshot folded into the history; every window ends here. */
  readonly asOf: string;
  readonly week: OrganizationChangeWindow | null;
  readonly month: OrganizationChangeWindow | null;
  /** Days in the month window with any opening or closing, oldest first. */
  readonly activeDays: readonly OrganizationChangeDay[];
  /** How long this organization's postings have stayed listed; null on a thin sample. */
  readonly daysListed: DaysListed | null;
}

function windowRange(asOf: string, days: number): DateRange {
  const to = todayIso(new Date(asOf));
  const from = new Date(Date.parse(`${to}T00:00:00Z`) - (days - 1) * DAY_MS)
    .toISOString()
    .slice(0, 10);
  return { from, to };
}

/**
 * A window is null when no snapshot ran inside it: reporting "no change" while
 * blind would read as a fact. Postings already listed when their source was
 * first collected are left out of `opened`; they measure coverage, not hiring.
 */
function windowOf(
  daily: readonly DailyJobActivity[],
  days: number,
): OrganizationChangeWindow | null {
  const inWindow = daily.slice(-days);
  if (!inWindow.some((day) => day.observed)) {
    return null;
  }
  const sum = (pick: (day: DailyJobActivity) => number) =>
    inWindow.reduce((total, day) => total + pick(day), 0);
  return {
    days,
    from: inWindow[0]!.date,
    to: inWindow.at(-1)!.date,
    opened: sum((day) => day.opened),
    reopened: sum((day) => day.reopened),
    closed: sum((day) => day.closed),
  };
}

/**
 * Whether a history record belongs to the organization, matched the way the
 * organization page matches jobs: by the canonical identity of the employer
 * name.
 */
export function organizationRecordMatcher(
  organizationId: string,
): (record: JobHistoryRecord) => boolean {
  const identityByEmployer = new Map<string, string>();
  return (record) => {
    const employer = record.employer?.trim();
    if (!employer) {
      return false;
    }
    let id = identityByEmployer.get(employer);
    if (id === undefined) {
      id = organizationIdentity(employer).id;
      identityByEmployer.set(employer, id);
    }
    return id === organizationId;
  };
}

/**
 * What changed in this organization's job postings, from the committed
 * history. Records are matched by `organizationRecordMatcher`.
 */
export function organizationChanges(
  history: JobHistory,
  organizationId: string,
): OrganizationChanges {
  const where = organizationRecordMatcher(organizationId);
  const { daily } = jobTrends(
    history,
    windowRange(history.updatedAt, 30),
    where,
  );
  return {
    asOf: history.updatedAt,
    week: windowOf(daily, 7),
    month: windowOf(daily, 30),
    activeDays: daily
      .filter((day) => day.opened > 0 || day.closed > 0)
      .map(({ date, opened, closed }) => ({ date, opened, closed })),
    daysListed: medianDaysListed(
      history,
      (record) => record.regional && where(record),
    ),
  };
}
