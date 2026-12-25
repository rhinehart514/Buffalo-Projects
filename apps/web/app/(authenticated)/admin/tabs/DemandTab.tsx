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
  formatTimestamp,
  relativeTime,
} from "../components/AdminAtoms";

import { Freshness } from "@/components/ui/Freshness";
import { DemandReportSchema, type DemandReport } from "@/demand/contracts";
import { cn } from "@/lib/utils";
import { getIdToken } from "@/services/http/getIdToken";
import { logger } from "@/utils/logger";

function results(count: number): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "result" : "results"}`;
}

function searches(count: number): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "search" : "searches"}`;
}

/** What "Looked for, not found" calls each kind. */
const KIND_NAMES: Record<DemandReport["lookedFor"][number]["kind"], string> = {
  job: "Jobs",
  event: "Events",
  funding: "Funding",
  organization: "Organizations",
  any: "Everything at once",
};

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
      setError("Unable to load search demand. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <AdminStatus kind="loading">Loading search demand…</AdminStatus>;
  }

  if (error) {
    return (
      <AdminStatus kind="error" onRetry={() => void load()}>
        {error}
      </AdminStatus>
    );
  }

  if (!report) {
    return (
      <AdminStatus kind="empty">
        No demand report yet. The daily refresh writes one after
        <code className="mx-1">pnpm data:demand</code>runs.
      </AdminStatus>
    );
  }

  return (
    <div className="min-w-0 font-sans">
      <div className="mb-6 grid gap-1">
        <p className="flex items-center gap-2 text-meta text-ink-3">
          <Freshness
            size="sm"
            state={
              Date.now() - Date.parse(report.generatedAt) < 36 * 3_600_000
                ? "current"
                : "stale"
            }
            label={
              Date.now() - Date.parse(report.generatedAt) < 36 * 3_600_000
                ? "Written by the last daily refresh"
                : "Not rewritten by a recent refresh"
            }
          />
          Updated {relativeTime(report.generatedAt)},{" "}
          {formatTimestamp(report.generatedAt)}
        </p>
        <p className="max-w-(--page-measure) text-body text-ink-2 tabular-nums">
          {searches(report.searches)} from {report.since} to {report.until}.
          {report.classifier === "none"
            ? " Intents were not classified on this run."
            : ""}
          {/* The map's type-to-filter box, retired 12/11, until its
              searches age out of the window. */}
          {report.surfaces?.filter
            ? ` ${searches(report.surfaces.filter)} typed into the board, ${searches(report.surfaces.ask)} asked.`
            : ""}
        </p>
      </div>

      <h3 className="mb-1 text-body font-medium text-ink">
        Looked for, not found
      </h3>
      <p className="mb-3 max-w-(--page-measure) text-body text-ink-2">
        Every public search, on the site and by agents, by the topics it named.
        These count searches, not people.
      </p>
      {report.lookedFor.length ? (
        report.lookedFor.map((kind) => (
          <section
            key={kind.kind}
            aria-label={KIND_NAMES[kind.kind]}
            className="mb-8"
          >
            <h4 className="text-body font-medium text-ink">
              {KIND_NAMES[kind.kind]}
            </h4>
            <p className="mb-1 text-meta text-ink-2 tabular-nums">
              {searches(kind.site)} on the site, {kind.agent} by agents.{" "}
              {kind.none} found nothing, {kind.few} found one or two.
            </p>
            {kind.terms.length ? (
              <ul className="border-t border-line">
                {kind.terms.map((term) => (
                  <li
                    key={term.id}
                    className="flex justify-between gap-4 border-b border-line py-2 text-body"
                  >
                    <span className="min-w-0 text-ink">{term.label}</span>
                    <span className="text-right tabular-nums text-ink-2">
                      {term.none} found nothing, {term.few} found one or two, on{" "}
                      {term.days} {term.days === 1 ? "day" : "days"} (
                      {term.site} site, {term.agent} agent)
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))
      ) : (
        <p className="mb-8 text-body text-ink-2">
          No searches counted in this window yet.
        </p>
      )}

      <h3 className="mb-1 text-body font-medium text-ink">
        Searched on the Map, found nothing
      </h3>
      {report.zeroResultQueries.length ? (
        <ul className="mb-8 border-t border-line">
          {report.zeroResultQueries.map((miss) => (
            <li
              key={miss.text}
              className="flex justify-between gap-4 border-b border-line py-2 text-body"
            >
              <span className="text-ink">{miss.text}</span>
              <span className="shrink-0 tabular-nums text-ink-2">
                {searches(miss.searches)}, {miss.visitors}{" "}
                {miss.visitors === 1 ? "visitor" : "visitors"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-8 text-body text-ink-2">
          No search came back empty in this window.
        </p>
      )}

      <h3 className="mb-1 text-body font-medium text-ink">
        Asked for, barely answered
      </h3>
      {report.gaps.length ? (
        <ul className="mb-8 border-t border-line">
          {report.gaps.map((gap) => (
            <li
              key={`${gap.intent}-${gap.summary}`}
              className="border-b border-line py-2 text-body"
            >
              <span className="font-medium text-ink">{gap.summary}</span>
              <span className="text-ink-2">
                {": "}
                {searches(gap.searches)} by {gap.visitors} visitors,{" "}
                {results(gap.maxResults)} at most
              </span>
              <span className="block text-meta text-ink-2">{gap.label}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-8 text-body text-ink-2">
          No search profile went unanswered for more than one visitor.
        </p>
      )}

      <h3 className="mb-1 text-body font-medium text-ink">By intent</h3>
      <table className={ADMIN_TABLE_CLASS}>
        <thead>
          <tr className={ADMIN_HEAD_ROW_CLASS}>
            <th className={ADMIN_TH_CLASS}>Intent</th>
            <th className={cn(ADMIN_TH_CLASS, "text-right")}>Searches</th>
            <th className={cn(ADMIN_TH_CLASS, "text-right")}>Visitors</th>
            <th className={cn(ADMIN_TH_CLASS, "text-right")}>No results</th>
            <th className={cn(ADMIN_TH_CLASS, "text-right")}>Median results</th>
          </tr>
        </thead>
        <tbody>
          {report.intents.map((row) => (
            <tr key={row.intent} className={ADMIN_TR_CLASS}>
              <td className={ADMIN_TD_CLASS}>{row.label}</td>
              <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                {row.searches}
              </td>
              <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                {row.visitors}
              </td>
              <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                {row.zeroResult}
              </td>
              <td className={cn(ADMIN_TD_CLASS, "text-right tabular-nums")}>
                {row.medianResults}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
