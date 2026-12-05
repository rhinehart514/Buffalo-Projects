"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ActionScoreboard as ActionScoreboardData } from "../contracts";

import { scoreboardResponse } from "./data";
import styles from "./OpportunityActions.module.css";

import { Link } from "@/components/common/Link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { authenticatedJsonRequest as buildingRequest } from "@/lib/http/authenticatedJsonRequest";
import { cn } from "@/lib/utils";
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
    <article className={cn(styles["page"], styles["workspace"])}>
      <Link className={styles["back"]} href="/start">
        View opportunities
      </Link>
      <header className={styles["intro"]}>
        <h1>What is the work leading to?</h1>
        <p>
          This internal scoreboard tracks evidence-backed opportunities,
          meaningful builder actions, created work and reviewed outcomes.
        </p>
      </header>
      {!uid ? (
        <div className={styles["notice"]}>
          <p>Sign in with an administrator account to view these measures.</p>
          <ButtonLink href="/signin?redirect=%2Fmanage%2Fopportunities">
            Sign in
          </ButtonLink>
        </div>
      ) : loading ? (
        <p role="status">Loading the outcome measures…</p>
      ) : error ? (
        <div role="alert">
          <p className={styles["error"]}>{error}</p>
          <p>The measures are unavailable. No replacement counts are shown.</p>
          <Button
            variant="outline"
            onClick={() => {
              void reload();
            }}
          >
            Try loading the scoreboard again
          </Button>
        </div>
      ) : scoreboard ? (
        <>
          <table className={styles["scoreboard"]}>
            <caption>Opportunity-to-action measures</caption>
            <thead>
              <tr>
                <th scope="col">Measure</th>
                <th scope="col">Count</th>
                <th scope="col">What counts</th>
              </tr>
            </thead>
            <tbody>
              {measures.map((measure) => (
                <tr key={measure.key}>
                  <th scope="row">{measure.label}</th>
                  <td>{scoreboard[measure.key].toLocaleString()}</td>
                  <td>
                    {scoreboard.definitions[measure.key] ??
                      "Definition not supplied by the measurement service."}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles["sectionNote"]}>
            {scoreboard.definitions["excluded"] ??
              "Admin, synthetic and unknown-identity activity is excluded."}{" "}
            Agent drafts, downloaded starters and unreviewed outcome claims are
            not verified real outcomes.
          </p>
          <p className={styles["sectionNote"]}>
            Self-reported outcomes awaiting independent verification:{" "}
            {scoreboard.selfReportedOutcomes.toLocaleString()}.
          </p>
          <p className={styles["updated"]}>
            Measured{" "}
            {new Date(scoreboard.measuredAt).toLocaleString("en-US", {
              timeZone: "America/New_York",
            })}{" "}
            Eastern.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              void reload();
            }}
          >
            Refresh measures
          </Button>
        </>
      ) : null}
    </article>
  );
}
