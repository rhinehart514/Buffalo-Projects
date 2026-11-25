"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { clientRequest } from "@/lib/http/clientRequest";
import { useProfileOwner } from "@/profile/owner";
import styles from "@/profile/public/record/Record.module.css";
import {
  engagementRoleLabels,
  engagementViewSchema,
  type BuilderEngagementCommand,
  type EngagementView,
} from "@/projectEngagements/contracts";
import { isPubliclyCredited } from "@/projectEngagements/core";

const engagementsSchema = z.object({
  engagements: z.array(engagementViewSchema),
});

const monthYear = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "America/New_York",
  });

/**
 * The owner's own view of their Organization credits on their page: each one
 * an Organization confirmed, and each one still waiting for its word. Only
 * the page's owner sees "Waiting for": a credit is public once both sides
 * signed it, never before. Either side can take it back, and it leaves both
 * pages. Everyone else gets `fallback`, the confirmed credits alone.
 */
export function OwnCredits({
  handle,
  fallback,
}: {
  handle: string;
  fallback: ReactNode;
}) {
  const owner = useProfileOwner(handle);
  const [engagements, setEngagements] = useState<
    readonly EngagementView[] | null
  >(null);
  const [working, setWorking] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const read = useCallback(async () => {
    try {
      const body = engagementsSchema.parse(
        await clientRequest<unknown>("/api/building/engagements", {
          cache: "no-store",
        }),
      );
      setEngagements(body.engagements);
    } catch {
      setEngagements(null);
    }
  }, []);
  useEffect(() => {
    if (owner) {
      void read();
    }
  }, [owner, read]);

  if (!owner || engagements === null) {
    return <>{fallback}</>;
  }
  const waiting = engagements.filter(
    (engagement) =>
      engagement.state === "proposed" && engagement.proposal.side === "project",
  );
  const confirmed = engagements.filter(isPubliclyCredited);
  if (waiting.length + confirmed.length === 0) {
    return <>{fallback}</>;
  }
  const act = async (
    engagement: EngagementView,
    command: BuilderEngagementCommand,
  ) => {
    setWorking(engagement.id);
    setProblem(null);
    try {
      await clientRequest<unknown>("/api/building/engagements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(command),
      });
      await read();
    } catch {
      setProblem("That didn’t save. Check your connection and try again.");
    } finally {
      setWorking(null);
    }
  };

  return (
    <section className={styles["plate"]} aria-label="Worked with">
      <div className={styles["plateHead"]}>
        <h3 className={styles["plateTitle"]}>Worked with</h3>
        <p className={styles["plateNote"]}>
          Shown once both sides confirm. A waiting one is only yours.
        </p>
      </div>
      <ul className={styles["statements"]}>
        {confirmed.map((engagement) => (
          <li key={engagement.id} className={styles["row"]}>
            <p className={styles["rowName"]}>
              {engagementRoleLabels[engagement.role]}{" "}
              {engagement.counterpart.path ? (
                <Link href={engagement.counterpart.path}>
                  {engagement.counterpart.name}
                </Link>
              ) : (
                engagement.counterpart.name
              )}
            </p>
            <p className={styles["rowLine"]}>{engagement.projectTitle}</p>
            <p className={styles["rowLine"]}>
              <span className={styles["word"]} data-tone="good">
                Confirmed by {engagement.counterpart.name}
              </span>
              {engagement.confirmedAt
                ? ` ${monthYear(engagement.confirmedAt)}`
                : ""}
            </p>
            <p className={styles["rowMoves"]}>
              <Button
                variant="surface"
                className={styles["textMove"]}
                disabled={working === engagement.id}
                onClick={() =>
                  void act(engagement, {
                    action: "credit",
                    id: engagement.id,
                    expectedRevision: engagement.revision,
                    show: false,
                  })
                }
              >
                Take back
              </Button>
            </p>
          </li>
        ))}
        {waiting.map((engagement) => (
          <li key={engagement.id} className={styles["row"]}>
            <p className={styles["rowName"]}>
              {engagementRoleLabels[engagement.role]}{" "}
              {engagement.counterpart.name}
            </p>
            <p className={styles["rowLine"]}>{engagement.projectTitle}</p>
            <p className={styles["rowLine"]}>
              <span className={styles["word"]} data-tone="quiet">
                Waiting for {engagement.counterpart.name}, only you see this
              </span>
            </p>
            <p className={styles["rowMoves"]}>
              <Button
                variant="surface"
                className={styles["textMove"]}
                disabled={working === engagement.id}
                onClick={() =>
                  void act(engagement, {
                    action: "withdraw",
                    id: engagement.id,
                    expectedRevision: engagement.revision,
                    note: "",
                  })
                }
              >
                Withdraw
              </Button>
            </p>
          </li>
        ))}
      </ul>
      {problem ? (
        <p role="alert" className={styles["quiet"]}>
          {problem}
        </p>
      ) : null}
    </section>
  );
}
