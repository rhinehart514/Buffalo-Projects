"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { ADMIN_PANEL_CLASS, formatTimestamp } from "../components/AdminAtoms";

import { Button } from "@/components/ui/Button";
import {
  JOB_REPORT_REASON_LABELS,
  JOB_REPORT_REASONS,
  JobReportSummarySchema,
  type JobReportReason,
  type JobReportSummary,
} from "@/jobs/reports/schema";
import { getIdToken } from "@/lib/http/getIdToken";
import { cn } from "@/lib/utils";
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
      setError("Failed to load job reports");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(days);
  }, [load, days]);

  if (loading) {
    return (
      <section className={cn(ADMIN_PANEL_CLASS, "font-sans")} aria-busy>
        <p
          role="status"
          className="py-10 text-center text-sm text-foreground-secondary"
        >
          Loading job reports…
        </p>
      </section>
    );
  }

  if (error || !summary) {
    return (
      <section className={cn(ADMIN_PANEL_CLASS, "font-sans")}>
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p role="alert" className="text-sm text-destructive">
            {error ?? "Failed to load job reports"}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void load(days)}
          >
            Try again
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className={cn(ADMIN_PANEL_CLASS, "font-sans")}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Job reports
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            {reports(summary.total)} in the last {summary.days} days, since{" "}
            {formatTimestamp(summary.since)}.
            {summary.truncated ? " Only the newest 1,000 are counted." : ""}
          </p>
        </div>
        <div className="flex gap-2">
          {[7, 30].map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={value === days ? "primary" : "secondary"}
              aria-pressed={value === days}
              onClick={() => setDays(value)}
            >
              {value} days
            </Button>
          ))}
        </div>
      </div>

      {summary.total === 0 ? (
        <p className="py-6 text-sm text-foreground-secondary">
          No one reported a listing in this window.
        </p>
      ) : (
        <>
          <p className="mb-6 text-sm text-foreground-secondary">
            {reasonBreakdown(summary.reasons)}
          </p>

          <h3 className="mb-2 text-sm font-semibold text-foreground">
            By employer and source
          </h3>
          <table className="mb-8 w-full text-left text-sm">
            <thead className="text-foreground-secondary">
              <tr>
                <th className="py-1 font-medium">Employer</th>
                <th className="py-1 font-medium">Source</th>
                <th className="py-1 text-right font-medium">Reports</th>
                <th className="py-1 text-right font-medium">Listings</th>
                <th className="py-1 text-right font-medium">Reporters</th>
              </tr>
            </thead>
            <tbody>
              {summary.groups.map((group) => (
                <tr
                  key={`${group.sourceId}|${group.employer}`}
                  className="border-t border-border align-top"
                >
                  <td className="py-1">
                    {group.employer}
                    <span className="block text-xs text-foreground-secondary">
                      {reasonBreakdown(group.reasons)}
                    </span>
                  </td>
                  <td className="py-1 text-foreground-secondary">
                    {group.sourceOrganization ?? group.sourceId}
                  </td>
                  <td className="py-1 text-right tabular-nums">
                    {group.total}
                  </td>
                  <td className="py-1 text-right tabular-nums">
                    {group.listings}
                  </td>
                  <td className="py-1 text-right tabular-nums">
                    {group.reporters}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3 className="mb-2 text-sm font-semibold text-foreground">Recent</h3>
          <ul className="flex flex-col gap-2">
            {summary.recent.map((report) => (
              <li
                key={report.id}
                className="border-b border-border pb-2 text-sm last:border-b-0"
              >
                <a
                  href={`/jobs/${encodeURIComponent(report.jobId)}`}
                  className="font-medium text-foreground underline-offset-2 hover:underline"
                >
                  {report.employer}
                </a>
                <span className="text-foreground-secondary">
                  {": "}
                  {JOB_REPORT_REASON_LABELS[report.reason]} ·{" "}
                  {formatTimestamp(report.createdAt)}
                </span>
                {report.note ? (
                  <span className="block text-foreground-secondary">
                    {report.note}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
