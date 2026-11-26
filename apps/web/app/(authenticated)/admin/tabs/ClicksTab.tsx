"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { ADMIN_PANEL_CLASS } from "../components/AdminAtoms";

import { Button } from "@/components/ui/Button";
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
    return (
      <section className={cn(ADMIN_PANEL_CLASS, "font-sans")} aria-busy>
        <p
          role="status"
          className="py-10 text-center text-sm text-foreground-secondary"
        >
          Loading outbound clicks…
        </p>
      </section>
    );
  }

  if (error || !report) {
    return (
      <section className={cn(ADMIN_PANEL_CLASS, "font-sans")}>
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p role="alert" className="text-sm text-destructive">
            {error ?? "No outbound click data"}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void load()}
          >
            Try again
          </Button>
        </div>
      </section>
    );
  }

  const active = report.days.filter((day) => day.total > 0);
  return (
    <section className={cn(ADMIN_PANEL_CLASS, "font-sans")}>
      <div className="mb-6">
        <h2 className="text-base font-semibold text-foreground">
          Outbound clicks
        </h2>
        <p className="mt-1 text-sm text-foreground-secondary">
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

      <h3 className="mb-2 text-sm font-semibold text-foreground">By day</h3>
      {active.length ? (
        <table className="mb-8 w-full text-left text-sm">
          <thead className="text-foreground-secondary">
            <tr>
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 text-right font-medium">Total</th>
              <th className="py-1 text-right font-medium">Jobs</th>
              <th className="py-1 text-right font-medium">Events</th>
              <th className="py-1 text-right font-medium">Apply</th>
              <th className="py-1 text-right font-medium">Source</th>
              <th className="py-1 text-right font-medium">Listings</th>
            </tr>
          </thead>
          <tbody>
            {active.map((day) => (
              <tr key={day.date} className="border-t border-border">
                <td className="py-1">
                  {day.date}
                  {day.spike ? (
                    <span className="ml-2 text-xs text-destructive">
                      spike: check before reading as demand
                    </span>
                  ) : null}
                </td>
                <td className="py-1 text-right tabular-nums">{day.total}</td>
                <td className="py-1 text-right tabular-nums">{day.job}</td>
                <td className="py-1 text-right tabular-nums">{day.event}</td>
                <td className="py-1 text-right tabular-nums">{day.apply}</td>
                <td className="py-1 text-right tabular-nums">{day.source}</td>
                <td className="py-1 text-right tabular-nums">{day.listings}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mb-8 text-sm text-foreground-secondary">
          No outbound clicks in this window.
        </p>
      )}

      <h3 className="mb-2 text-sm font-semibold text-foreground">
        Most-followed listings
      </h3>
      {report.topListings.length ? (
        <ul className="flex flex-col gap-1">
          {report.topListings.map((listing) => (
            <li
              key={`${listing.kind}:${listing.listingId}`}
              className="flex justify-between gap-4 border-b border-border pb-1 text-sm last:border-b-0"
            >
              <span className="min-w-0 truncate">
                <Link
                  href={listing.detailPath}
                  className="text-foreground underline-offset-2 hover:underline"
                >
                  {listing.listingId}
                </Link>
                {listing.organization ? (
                  <span className="text-foreground-secondary">
                    {" · "}
                    {listing.organization}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 tabular-nums text-foreground-secondary">
                {clicks(listing.clicks)} ({listing.apply} apply,{" "}
                {listing.source} source) over {listing.days}{" "}
                {listing.days === 1 ? "day" : "days"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
