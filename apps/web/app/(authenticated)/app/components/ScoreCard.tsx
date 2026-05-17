"use client";

import { AnimatePresence, motion } from "framer-motion";
import { TrendingUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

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
  const [prevScore, setPrevScore] = useState<number | null>(null);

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
          if (data?.scores.standout !== undefined) {
            setPrevScore(data.scores.standout);
          }
          setData(result);
        }
      } catch {
        // Silently fail - component just won't show
      } finally {
        setLoading(false);
      }
    }
    void fetchScores();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="rounded-card border border-glass-border bg-glass-fill p-6 backdrop-blur-surface">
        <div className="h-[140px] animate-pulse rounded-panel bg-glass-fill-elevated" />
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const score = data.scores.standout;
  const gaps = data.reasons.gaps.slice(0, 3);
  const didIncrease = prevScore !== null && score > prevScore;

  return (
    <div className="rounded-card border border-glass-border bg-glass-fill p-6 shadow-2xl shadow-black/10 backdrop-blur-surface">
      {/* Header row */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-foreground">
          Standout Score
        </h2>
        <AnimatePresence mode="wait">
          <motion.div
            key={score}
            initial={prevScore !== null ? { scale: 1.15, opacity: 0 } : false}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="flex items-center gap-2"
          >
            <span className="font-[family-name:var(--font-geist)] text-[28px] font-bold leading-none text-primary">
              {score}
            </span>
            {didIncrease && (
              <motion.span
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-success"
              >
                <TrendingUp size={16} strokeWidth={1.5} />
              </motion.span>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Score label */}
      <p className="mb-5 text-[12px] text-foreground-secondary">
        How much you stand out to recruiters
      </p>

      {/* Gap actions */}
      {gaps.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-foreground-secondary">
            Quick wins
          </span>
          {gaps.map((gap, i) => (
            <Link
              key={i}
              href={getGapHref(gap)}
              className="group -mx-3 flex items-center gap-2.5 rounded-control px-3 py-2 transition-colors hover:bg-glass-fill-elevated"
            >
              <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10">
                <span className="text-[10px] font-medium text-primary">
                  {i + 1}
                </span>
              </div>
              <span className="text-[13px] text-foreground-secondary transition-colors group-hover:text-foreground">
                {shortenGap(gap)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
