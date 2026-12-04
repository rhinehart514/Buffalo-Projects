"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import type { ActionScoreboard as ActionScoreboardData } from "../contracts";

import { scoreboardResponse } from "./data";

import { Button, ButtonLink } from "@/components/ui/Button";
import { authenticatedJsonRequest as buildingRequest } from "@/lib/http/authenticatedJsonRequest";
import { useAuthStore } from "@/stores/authStore";

const measures = [
  { key: "verifiedOpportunities", label: "Verified opportunities" },
  { key: "buildersActivated", label: "Builders activated" },
  { key: "thingsCreated", label: "Things created" },
  { key: "realOutcomes", label: "Real outcomes" },
] as const;
export function ActionScoreboard({
  send = buildingRequest,
}: {
  send?: typeof buildingRequest;
}) {
  const uid = useAuthStore((state) => state.user?.uid);
  return <ScoreboardSession key={uid ?? "visitor"} uid={uid} send={send} />;
}
function ScoreboardSession({
  uid,
  send,
}: {
  uid: string | undefined;
  send: typeof buildingRequest;
}) {
  const [scoreboard, setScoreboard] = useState<ActionScoreboardData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const sequence = useRef(0);
  const reload = useCallback(async () => {
    const request = ++sequence.current;
    setScoreboard(null);
    setError(null);
    if (!uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await send(
        "/api/opportunity-actions/scoreboard",
        scoreboardResponse,
      );
      if (sequence.current === request) {
        setScoreboard(result.scoreboard);
      }
    } catch (cause) {
      if (sequence.current === request) {
        setError(
          cause instanceof Error
            ? cause.message
            : "The scoreboard could not be loaded. Try again shortly.",
        );
      }
    } finally {
      if (sequence.current === request) {
        setLoading(false);
      }
    }
  }, [uid, send]);
  useEffect(() => {
    void reload();
    return () => {
      sequence.current = -1;
    };
  }, [reload]);
  return (
    <div className="grid min-w-0 gap-6 font-sans text-ink">
      {!uid ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-body text-ink-2">
            Sign in with an administrator account to view these measures.
          </p>
          <ButtonLink href="/signin?redirect=%2Fmanage%2Fopportunities">
            Sign in
          </ButtonLink>
        </div>
      ) : loading ? (
        <p role="status" className="text-body text-ink-2">
          Loading the outcome measures…
        </p>
      ) : error ? (
        <div role="alert" className="grid justify-items-start gap-2">
          <p className="text-body text-error-ink">{error}</p>
          <p className="text-body text-ink-2">
            The measures are unavailable. No replacement counts are shown.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void reload();
            }}
          >
            Try loading the scoreboard again
          </Button>
        </div>
      ) : scoreboard ? (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-meta text-ink-3">
            <p>
              Measured{" "}
              {new Date(scoreboard.measuredAt).toLocaleString("en-US", {
                timeZone: "America/New_York",
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}{" "}
              Eastern
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void reload();
              }}
            >
              Refresh measures
            </Button>
            <Link
              className="text-control font-medium text-link hover:underline"
              href="/start"
            >
              View opportunities
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body">
              <caption className="sr-only">
                Opportunity-to-action measures
              </caption>
              <thead>
                <tr className="border-b border-line text-meta whitespace-nowrap text-ink-3">
                  <th scope="col" className="h-8 pr-6 font-medium">
                    Measure
                  </th>
                  <th scope="col" className="h-8 pr-6 text-right font-medium">
                    Count
                  </th>
                  <th scope="col" className="h-8 font-medium">
                    What counts
                  </th>
                </tr>
              </thead>
              <tbody>
                {measures.map((measure) => (
                  <tr key={measure.key} className="border-b border-line">
                    <th
                      scope="row"
                      className="py-3 pr-6 align-baseline font-medium whitespace-nowrap text-ink"
                    >
                      {measure.label}
                    </th>
                    <td className="py-3 pr-6 text-right align-baseline font-display text-title tabular-nums text-ink">
                      {scoreboard[measure.key].toLocaleString()}
                    </td>
                    <td className="max-w-(--page-measure) py-3 align-baseline text-ink-2">
                      {scoreboard.definitions[measure.key] ??
                        "Definition not supplied by the measurement service."}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid max-w-(--page-measure) gap-1 text-meta text-ink-2">
            <p>
              {scoreboard.definitions["excluded"] ??
                "Admin, synthetic and unknown-identity activity is excluded."}{" "}
              Agent drafts, downloaded starters and unreviewed outcome claims
              are not verified real outcomes.
            </p>
            <p>
              Self-reported outcomes awaiting independent verification:{" "}
              {scoreboard.selfReportedOutcomes.toLocaleString()}.
            </p>
          </div>
        </>
      ) : null}
    </div>
  );
}
