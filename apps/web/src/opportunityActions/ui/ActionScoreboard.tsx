"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ActionScoreboard as ActionScoreboardData } from "../contracts";

import { scoreboardResponse } from "./data";

import { Link } from "@/components/common/Link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { authenticatedJsonRequest as buildingRequest } from "@/lib/http/authenticatedJsonRequest";
import { useAuthStore } from "@/stores/authStore";

// Each measure as state: its count, how it moved, one plain line. The
// service's full definitions sit behind "What counts".
const measures = [
  {
    key: "verifiedOpportunities",
    label: "Verified opportunities",
    line: "Published offers confirmed at their source right now.",
    moves: "Moves when a published offer checks out at its source.",
  },
  {
    key: "buildersActivated",
    label: "Builders activated",
    line: "Builders who recorded work, not just started.",
    moves: "Moves when a builder records work on an opportunity.",
  },
  {
    key: "thingsCreated",
    label: "Things created",
    line: "Working public links builders made.",
    moves: "Moves when a builder adds a link that loads.",
  },
  {
    key: "realOutcomes",
    label: "Real outcomes",
    line: "Results an operator checked.",
    moves: "Moves when you verify an outcome a builder reported.",
  },
] as const;

function movement(
  scoreboard: ActionScoreboardData,
  key: (typeof measures)[number]["key"],
): string | null {
  const recent = scoreboard.recent;
  if (!recent || key === "verifiedOpportunities") {
    return null;
  }
  const value = recent[key];
  return value > 0
    ? `+${value.toLocaleString("en-US")} in ${recent.windowDays} days`
    : `None in ${recent.windowDays} days`;
}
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
          <dl className="grid grid-cols-1 border-t border-line sm:grid-cols-2 2xl:grid-cols-4">
            {measures.map((measure) => {
              const value = scoreboard[measure.key];
              const moved = movement(scoreboard, measure.key);
              return (
                <div
                  key={measure.key}
                  className="grid content-start gap-1 border-b border-line py-4 sm:pr-6"
                >
                  <dt className="text-body font-medium text-ink">
                    {measure.label}
                  </dt>
                  <dd className="flex items-baseline gap-3">
                    <span className="font-display text-number text-ink tabular-nums">
                      {value.toLocaleString("en-US")}
                    </span>
                    {moved ? (
                      <span
                        className={
                          moved.startsWith("+")
                            ? "text-meta font-medium text-ink"
                            : "text-meta text-ink-3"
                        }
                      >
                        {moved}
                      </span>
                    ) : (
                      <span className="text-meta text-ink-3">Current</span>
                    )}
                  </dd>
                  <dd className="text-meta text-ink-2">
                    {value === 0 ? measure.moves : measure.line}
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="text-body text-ink-2 tabular-nums">
            Self-reported outcomes awaiting independent verification:{" "}
            {scoreboard.selfReportedOutcomes.toLocaleString()}.
          </p>
          <details className="group max-w-(--page-measure) text-meta text-ink-2">
            <summary className="w-max cursor-pointer text-control font-medium text-ink-2 hover:text-ink">
              What counts
            </summary>
            <dl className="mt-2 grid gap-2">
              {measures.map((measure) => (
                <div key={measure.key}>
                  <dt className="font-medium text-ink">{measure.label}</dt>
                  <dd>
                    {scoreboard.definitions[measure.key] ??
                      "Definition not supplied by the measurement service."}
                  </dd>
                </div>
              ))}
              <div>
                <dt className="font-medium text-ink">Left out</dt>
                <dd>
                  {scoreboard.definitions["excluded"] ??
                    "Admin, synthetic and unknown-identity activity is excluded."}{" "}
                  Agent drafts, downloaded starters and unreviewed outcome
                  claims are not verified real outcomes.
                </dd>
              </div>
            </dl>
          </details>
        </>
      ) : null}
    </div>
  );
}
