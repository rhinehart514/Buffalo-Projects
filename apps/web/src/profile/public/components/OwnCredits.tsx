"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { z } from "zod";

import { BentoTile } from "@/components/composition/Bento";
import { Button } from "@/components/ui/Button";
import { clientRequest } from "@/lib/http/clientRequest";
import { useProfileOwner } from "@/profile/owner";
import {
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
    <BentoTile span={2} className="self-start">
      <h3 className="text-sm font-medium text-foreground">Organizations</h3>
      <ul className="mt-3 flex flex-col gap-3">
        {confirmed.map((engagement) => (
          <li key={engagement.id} className="text-[13px] leading-6">
            <p className="text-foreground">
              {engagement.projectTitle} with {engagement.counterpart.name}
            </p>
            <p className="text-foreground-tertiary">
              Said by you ·{" "}
              <span className="font-medium text-success">
                Confirmed by {engagement.counterpart.name}
              </span>
              {engagement.confirmedAt
                ? ` · ${monthYear(engagement.confirmedAt)}`
                : ""}{" "}
              ·{" "}
              <Button
                variant="surface"
                className="inline underline-offset-2 hover:underline focus-blue"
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
          <li key={engagement.id} className="text-[13px] leading-6">
            <p className="text-foreground">
              {engagement.projectTitle} with {engagement.counterpart.name}
            </p>
            <p className="text-foreground-tertiary">
              Said by you · Waiting for {engagement.counterpart.name} · only you
              see this ·{" "}
              <Button
                variant="surface"
                className="inline underline-offset-2 hover:underline focus-blue"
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
        <p role="alert" className="mt-2 text-[12px] text-destructive">
          {problem}
        </p>
      ) : null}
    </BentoTile>
  );
}
