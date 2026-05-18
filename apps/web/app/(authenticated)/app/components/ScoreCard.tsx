"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button, ReadinessGate, Surface } from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import type { ScoreBreakdown } from "@/services/scoring";

// Map gap action text to appropriate routes
function getGapHref(gap: string): string {
  const lower = gap.toLowerCase();
  if (lower.includes("project")) {
    return "/app/projects/new";
  }
  if (lower.includes("milestone") || lower.includes("shipped")) {
    return "/app";
  }
  if (lower.includes("ai tools") || lower.includes("student profile")) {
    return "/app/settings";
  }
  if (lower.includes("vouch") || lower.includes("endorsement")) {
    return "/app/use";
  }
  if (lower.includes("bio") || lower.includes("one-liner")) {
    return "/app/settings";
  }
  if (lower.includes("github")) {
    return "/app/sources";
  }
  if (
    lower.includes("school") ||
    lower.includes("major") ||
    lower.includes("grad")
  ) {
    return "/app/settings";
  }
  if (lower.includes("work entr")) {
    return "/app";
  }
  return "/app";
}

// Shorten gap text for display
function shortenGap(gap: string): string {
  if (gap.includes("Ship at least 2 work entries")) {
    return "Log work more consistently";
  }
  if (gap.includes("Make at least one project public")) {
    return "Add a public project";
  }
  if (gap.includes("Log 5 milestones")) {
    return "Log more milestones";
  }
  if (gap.includes("List the AI tools")) {
    return "Add AI tools to profile";
  }
  if (gap.includes("Get 3 endorsements")) {
    return "Request vouches";
  }
  if (gap.includes("Add a one-liner and a bio")) {
    return "Complete your bio";
  }
  if (gap.includes("Connect GitHub")) {
    return "Connect GitHub";
  }
  if (gap.includes("Complete school")) {
    return "Complete student info";
  }
  return gap.slice(0, 40) + (gap.length > 40 ? "..." : "");
}

export function ScoreCard() {
  const [data, setData] = useState<ScoreBreakdown | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchScores() {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch("/api/builder/scores", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const result = (await res.json()) as ScoreBreakdown;
          setData(result);
        }
      } catch {
        // Silently fail - component just won't show
      } finally {
        setLoading(false);
      }
    }
    void fetchScores();
  }, []);

  if (loading) {
    return (
      <Surface variant="panel" radius="lg" padding="xl">
        <div className="h-[140px] animate-pulse rounded-panel bg-glass-fill-elevated" />
      </Surface>
    );
  }

  if (!data) {
    return null;
  }

  const score = data.scores.standout;
  const gaps = data.reasons.gaps.slice(0, 3);
  const primaryGap = gaps[0];
  const primaryHref = primaryGap ? getGapHref(primaryGap) : "/app/use";
  const gateStatus =
    score >= 80 && gaps.length === 0
      ? "ready"
      : score < 40
        ? "blocked"
        : "not-ready";

  return (
    <ReadinessGate
      status={gateStatus}
      title={gaps.length > 0 ? "Proof needs repair" : "Ready to send"}
      description={
        gaps.length > 0
          ? "Use the next repair before treating this project as reviewer-ready."
          : "Your proof is in good shape. Package the strongest link for the next audience."
      }
      checks={
        gaps.length > 0
          ? gaps.map((gap) => ({
              label: shortenGap(gap),
              status: "missing" as const,
              description: gap,
            }))
          : [
              {
                label: "Reviewer proof",
                status: "ready" as const,
                description:
                  "The current scan does not show major missing proof items.",
              },
            ]
      }
      nextAction={
        <Button asChild size="sm">
          <Link href={primaryHref}>
            {gaps.length > 0 ? "Fix top gap" : "Open send kit"}
          </Link>
        </Button>
      }
      secondaryAction={
        <span className="rounded-full border border-glass-border bg-background px-3 py-1.5 text-xs font-medium tabular-nums text-foreground-secondary">
          {score}% ready
        </span>
      }
    />
  );
}
