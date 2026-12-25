"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import {
  ADMIN_HEAD_ROW_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TD_CLASS,
  ADMIN_TH_CLASS,
  ADMIN_TR_CLASS,
  AdminStatus,
  AdminToolbar,
  formatTimestamp,
  relativeTime,
} from "../components/AdminAtoms";
import { AdminSeries, byDateAscending } from "../components/AdminSeries";

import { FilterToggleGroup } from "@/components/ui/Filter";
import { Mark } from "@/components/ui/Mark";
import { Toggle } from "@/components/ui/toggle";
import {
  JOB_REPORT_REASON_LABELS,
  JOB_REPORT_REASONS,
  JobReportSummarySchema,
  type JobReportReason,
  type JobReportSummary,
} from "@/jobs/reports/schema";
import { cn } from "@/lib/utils";
import { organizationMark } from "@/organizations/marks";
import { getIdToken } from "@/services/http/getIdToken";
import { logger } from "@/utils/logger";

function reports(count: number): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "report" : "reports"}`;
}

function reasonBreakdown(counts: Record<JobReportReason, number>): string {
  return JOB_REPORT_REASONS.filter((reason) => counts[reason] > 0)
    .map((reason) => `${JOB_REPORT_REASON_LABELS[reason]} ${counts[reason]}`)
    .join(" · ");
}

/** "Something wrong?" reports from job pages, grouped for the weekly review. */
export function JobReportsTab() {
  const [summary, setSummary] = useState<JobReportSummary | null>(null);
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (windowDays: number) => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const res = await fetch(`/api/admin/job-reports?days=${windowDays}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = z
        .object({ data: JobReportSummarySchema })
        .parse(await res.json());
      setSummary(json.data);
    } catch (err) {
      logger.error("Failed to load admin/job-reports:", err);
      setError("Unable to load job reports. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(days);
  }, [load, days]);

  if (loading) {
    return <AdminStatus kind="loading">Loading job reports…</AdminStatus>;
  }

  if (error || !summary) {
    return (
      <AdminStatus kind="error" onRetry={() => void load(days)}>
        {error ?? "Unable to load job reports. Refresh to try again."}
      </AdminStatus>
    );
  }

  return (
    <div className="min-w-0 font-sans">
      <div className="mb-4">
        <AdminToolbar
          controls={
            <FilterToggleGroup
              value={String(days)}
              onValueChange={(next) => setDays(Number(next))}
            >
              {[7, 30].map((value) => (
                <Toggle
                  variant="filter"
                  key={value}
                  value={String(value)}
                  type="button"
                  size="sm"
                >
                  {value} days
                </Toggle>
              ))}
            </FilterToggleGroup>
          }
        >
          {reports(summary.total)} in the last {summary.days} days, since{" "}
          {formatTimestamp(summary.since)}.
          {summary.truncated ? " Only the newest 1,000 are counted." : ""}
        </AdminToolbar>
      </div>

      {summary.byDay && summary.total > 0 ? (
        <AdminSeries
          className="mb-6"
          points={byDateAscending(summary.byDay).map((day) => ({
            label: day.date,
            value: day.total,
          }))}
          unit={["report", "reports"]}
          empty={"No reports in this window."}
          caption="Reports per day in Buffalo"
        />
      ) : null}

      {summary.total === 0 ? (
        <AdminStatus kind="empty">
          No one reported a listing in this window.
        </AdminStatus>
      ) : (
        <>
          <p className="mb-6 text-body text-ink-2">
            {reasonBreakdown(summary.reasons)}
          </p>

          <h3 className="mb-1 text-body font-medium text-ink">
            By employer and source
          </h3>
          <table className={cn(ADMIN_TABLE_CLASS, "mb-8")}>
            <thead>
              <tr className={ADMIN_HEAD_ROW_CLASS}>
                <th className={ADMIN_TH_CLASS}>Employer</th>
                <th className={ADMIN_TH_CLASS}>Source</th>
                <th className={cn(ADMIN_TH_CLASS, "text-right")}>Reports</th>
                <th className={cn(ADMIN_TH_CLASS, "text-right")}>Listings</th>
                <th className={cn(ADMIN_TH_CLASS, "text-right")}>Reporters</th>
              </tr>
            </thead>
            <tbody>
              {summary.groups.map((group) => (
                <tr
                  key={`${group.sourceId}|${group.employer}`}
                  className={ADMIN_TR_CLASS}
                >
                  <td className={ADMIN_TD_CLASS}>
                    <span className="flex items-start gap-2.5">
                      <Mark
                        size="sm"
                        name={group.employer}
                        src={organizationMark(group.employer)?.src}
                      />
                      <span className="grid">
                        <span className="font-medium text-ink">
                          {group.employer}
                        </span>
                        <span className="text-meta text-ink-2">
                          <span>{reasonBreakdown(group.reasons)}</span>
                          <span className="text-ink-3">
                            {" · "}last {relativeTime(group.latestAt)}
                          </span>
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "text-ink-2")}>
                    {group.sourceOrganization ?? group.sourceId}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                    {group.total}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                    {group.listings}
                  </td>
                  <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                    {group.reporters}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3 className="mb-1 text-body font-medium text-ink">Recent</h3>
          <ul className="border-t border-line">
            {summary.recent.map((report) => (
              <li
                key={report.id}
                className="border-b border-line py-2 text-body"
              >
                <a
                  href={`/jobs/${encodeURIComponent(report.jobId)}`}
                  className="font-medium text-ink underline-offset-2 hover:underline"
                >
                  {report.employer}
                </a>
                <span className="text-ink-2">
                  {": "}
                  {JOB_REPORT_REASON_LABELS[report.reason]} ·{" "}
                  {formatTimestamp(report.createdAt)}
                </span>
                {report.note ? (
                  <span className="block text-ink-2">{report.note}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
