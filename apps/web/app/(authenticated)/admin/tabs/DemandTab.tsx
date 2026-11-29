"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { ADMIN_PANEL_CLASS, formatTimestamp } from "../components/AdminAtoms";

import { Button } from "@/components/ui/Button";
import { DemandReportSchema, type DemandReport } from "@/demand/contracts";
import { getIdToken } from "@/lib/http/getIdToken";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

function results(count: number): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "result" : "results"}`;
}

function searches(count: number): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "search" : "searches"}`;
}

/** What people searched for, and what they asked for that the site lacks. */
export function DemandTab() {
  const [report, setReport] = useState<DemandReport | null>(null);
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
      const res = await fetch("/api/admin/search-demand", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = z
        .object({ data: DemandReportSchema.nullable() })
        .parse(await res.json());
      setReport(json.data);
    } catch (err) {
      logger.error("Failed to load admin/search-demand:", err);
      setError("Failed to load search demand");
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
          Loading search demand…
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className={cn(ADMIN_PANEL_CLASS, "font-sans")}>
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p role="alert" className="text-sm text-destructive">
            {error}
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

  if (!report) {
    return (
      <section className={cn(ADMIN_PANEL_CLASS, "font-sans")}>
        <p className="py-10 text-center text-sm text-foreground-secondary">
          No demand report yet. The daily refresh writes one after
          <code className="mx-1">pnpm data:demand</code>runs.
        </p>
      </section>
    );
  }

  return (
    <section className={cn(ADMIN_PANEL_CLASS, "font-sans")}>
      <div className="mb-6">
        <h2 className="text-base font-semibold text-foreground">
          Search demand
        </h2>
        <p className="mt-1 text-sm text-foreground-secondary">
          {searches(report.searches)} from {report.since} to {report.until}.
          Updated {formatTimestamp(report.generatedAt)}.
          {report.classifier === "none"
            ? " Intents were not classified on this run."
            : ""}
          {report.surfaces
            ? ` ${searches(report.surfaces.filter)} typed into the board, ${searches(report.surfaces.ask)} asked.`
            : ""}
        </p>
      </div>

      <h3 className="mb-2 text-sm font-semibold text-foreground">
        Searched, found nothing
      </h3>
      {report.zeroResultQueries.length ? (
        <ul className="mb-8 flex flex-col gap-1">
          {report.zeroResultQueries.map((miss) => (
            <li
              key={miss.text}
              className="flex justify-between gap-4 border-b border-border pb-1 text-sm last:border-b-0"
            >
              <span className="text-foreground">{miss.text}</span>
              <span className="shrink-0 tabular-nums text-foreground-secondary">
                {searches(miss.searches)}, {miss.visitors}{" "}
                {miss.visitors === 1 ? "visitor" : "visitors"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-8 text-sm text-foreground-secondary">
          No search came back empty in this window.
        </p>
      )}

      <h3 className="mb-2 text-sm font-semibold text-foreground">
        Asked for, barely answered
      </h3>
      {report.gaps.length ? (
        <ul className="mb-8 flex flex-col gap-2">
          {report.gaps.map((gap) => (
            <li
              key={`${gap.intent}-${gap.summary}`}
              className="border-b border-border pb-2 text-sm last:border-b-0"
            >
              <span className="font-medium text-foreground">{gap.summary}</span>
              <span className="text-foreground-secondary">
                {": "}
                {searches(gap.searches)} by {gap.visitors} visitors,{" "}
                {results(gap.maxResults)} at most
              </span>
              <span className="block text-xs text-foreground-secondary">
                {gap.label}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-8 text-sm text-foreground-secondary">
          No search profile went unanswered for more than one visitor.
        </p>
      )}

      <h3 className="mb-2 text-sm font-semibold text-foreground">By intent</h3>
      <table className="w-full text-left text-sm">
        <thead className="text-foreground-secondary">
          <tr>
            <th className="py-1 font-medium">Intent</th>
            <th className="py-1 text-right font-medium">Searches</th>
            <th className="py-1 text-right font-medium">Visitors</th>
            <th className="py-1 text-right font-medium">No results</th>
            <th className="py-1 text-right font-medium">Median results</th>
          </tr>
        </thead>
        <tbody>
          {report.intents.map((row) => (
            <tr key={row.intent} className="border-t border-border">
              <td className="py-1">{row.label}</td>
              <td className="py-1 text-right tabular-nums">{row.searches}</td>
              <td className="py-1 text-right tabular-nums">{row.visitors}</td>
              <td className="py-1 text-right tabular-nums">{row.zeroResult}</td>
              <td className="py-1 text-right tabular-nums">
                {row.medianResults}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
