"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import {
  ADMIN_HEAD_ROW_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TD_CLASS,
  ADMIN_TH_CLASS,
  ADMIN_TR_CLASS,
  AdminStatus,
} from "../components/AdminAtoms";

import { getIdToken } from "@/lib/http/getIdToken";
import {
  OutboundClickReportSchema,
  type OutboundClickReport,
} from "@/lib/outboundClickReport";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

function clicks(count: number): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "click" : "clicks"}`;
}

/** Outbound apply and source clicks: per day, and the listings people follow. */
export function ClicksTab() {
  const [report, setReport] = useState<OutboundClickReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const res = await fetch("/api/admin/outbound-clicks", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = z
        .object({ data: OutboundClickReportSchema })
        .parse(await res.json());
      setReport(json.data);
    } catch (err) {
      logger.error("Failed to load admin/outbound-clicks:", err);
      setError("Failed to load outbound clicks");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <AdminStatus kind="loading">Loading outbound clicks…</AdminStatus>;
  }

  if (error || !report) {
    return (
      <AdminStatus kind="error" onRetry={() => void load()}>
        {error ?? "No outbound click data"}
      </AdminStatus>
    );
  }

  const active = report.days.filter((day) => day.total > 0);
  return (
    <div className="min-w-0 font-sans">
      <div className="mb-6">
        <p className="max-w-(--page-measure) text-body text-ink-2 tabular-nums">
          {clicks(report.total)} from {report.since} to {report.until}; a
          typical day has {report.medianDaily.toLocaleString("en-US")}. Counts
          browser navigations once per visitor, listing and link a day;
          prefetches, HEAD requests, crawlers and sweeps are redirected but not
          counted.
          {report.unreadable
            ? ` ${report.unreadable} counter documents could not be read.`
            : ""}
        </p>
      </div>

      <h3 className="mb-1 text-body font-medium text-ink">By day</h3>
      {active.length ? (
        <table className={cn(ADMIN_TABLE_CLASS, "mb-8")}>
          <thead>
            <tr className={ADMIN_HEAD_ROW_CLASS}>
              <th className={ADMIN_TH_CLASS}>Day</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Total</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Jobs</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Events</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Apply</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Source</th>
              <th className={cn(ADMIN_TH_CLASS, "text-right")}>Listings</th>
            </tr>
          </thead>
          <tbody>
            {active.map((day) => (
              <tr key={day.date} className={ADMIN_TR_CLASS}>
                <td className={ADMIN_TD_CLASS}>
                  {day.date}
                  {day.spike ? (
                    <span className="ml-2 text-meta text-error-ink">
                      spike: check before reading as demand
                    </span>
                  ) : null}
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                  {day.total}
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                  {day.job}
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                  {day.event}
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                  {day.apply}
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                  {day.source}
                </td>
                <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                  {day.listings}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mb-8 text-body text-ink-2">
          No outbound clicks in this window.
        </p>
      )}

      <h3 className="mb-1 text-body font-medium text-ink">
        Most-followed listings
      </h3>
      {report.topListings.length ? (
        <ul className="border-t border-line">
          {report.topListings.map((listing) => (
            <li
              key={`${listing.kind}:${listing.listingId}`}
              className="flex justify-between gap-4 border-b border-line py-2 text-body"
            >
              <span className="min-w-0 truncate">
                <Link
                  href={listing.detailPath}
                  className="text-ink underline-offset-2 hover:underline"
                >
                  {listing.listingId}
                </Link>
                {listing.organization ? (
                  <span className="text-ink-2">
                    {" · "}
                    {listing.organization}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 tabular-nums text-ink-2">
                {clicks(listing.clicks)} ({listing.apply} apply,{" "}
                {listing.source} source) over {listing.days}{" "}
                {listing.days === 1 ? "day" : "days"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body text-ink-2">
          No listing was followed in this window.
        </p>
      )}
    </div>
  );
}
