import {
  JOB_REPORT_REASONS,
  type JobReportGroup,
  type JobReportReason,
  type JobReportRecord,
  type JobReportSummary,
} from "./schema";

import { addDays, todayIso } from "@/time/buffaloDate";

export const JOB_REPORT_RECENT_LIMIT = 100;

function emptyReasons(): Record<JobReportReason, number> {
  return Object.fromEntries(
    JOB_REPORT_REASONS.map((reason) => [reason, 0]),
  ) as Record<JobReportReason, number>;
}

interface GroupAccumulator {
  group: Omit<JobReportGroup, "listings" | "reporters">;
  listings: Set<string>;
  reporters: Set<string>;
}

/**
 * Counts reports by employer and source for the weekly review. A group with
 * many reports from one reporter reads differently from the same count across
 * many people, so distinct reporters and listings are counted separately.
 */
export function summarizeJobReports(
  reports: ReadonlyArray<JobReportRecord & { id: string }>,
  window: { since: string; days: number; truncated: boolean },
): JobReportSummary {
  const reasons = emptyReasons();
  const groups = new Map<string, GroupAccumulator>();
  for (const report of reports) {
    reasons[report.reason] += 1;
    const key = `${report.sourceId}|${report.employer}`;
    const current = groups.get(key) ?? {
      group: {
        employer: report.employer,
        sourceId: report.sourceId,
        sourceOrganization: report.sourceOrganization,
        total: 0,
        reasons: emptyReasons(),
        latestAt: report.createdAt,
      },
      listings: new Set<string>(),
      reporters: new Set<string>(),
    };
    current.group.total += 1;
    current.group.reasons[report.reason] += 1;
    if (report.createdAt > current.group.latestAt) {
      current.group.latestAt = report.createdAt;
    }
    current.listings.add(report.jobId);
    current.reporters.add(report.ipHash);
    groups.set(key, current);
  }
  const recent = [...reports]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, JOB_REPORT_RECENT_LIMIT)
    .map(({ ipHash: _ipHash, ...report }) => report);
  // Every Buffalo day in the window, zero days included, so a quiet day reads
  // as quiet rather than missing.
  const perDay = new Map<string, number>();
  for (const report of reports) {
    const day = todayIso(new Date(report.createdAt));
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const first = todayIso(new Date(window.since));
  const byDay = Array.from({ length: window.days + 1 }, (_, index) => {
    const date = addDays(first, index);
    return { date, total: perDay.get(date) ?? 0 };
  });
  return {
    since: window.since,
    days: window.days,
    total: reports.length,
    byDay,
    truncated: window.truncated,
    reasons,
    groups: [...groups.values()]
      .map(({ group, listings, reporters }) => ({
        ...group,
        listings: listings.size,
        reporters: reporters.size,
      }))
      .sort(
        (left, right) =>
          right.total - left.total ||
          right.latestAt.localeCompare(left.latestAt),
      ),
    recent,
  };
}
