"use client";

import { IconSparkles } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import type { ScoreBreakdown } from "@/services/scoring";

export function StandoutCard() {
  const [data, setData] = useState<ScoreBreakdown | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const idToken = await getAuth().currentUser?.getIdToken();
        if (!idToken) {
          return;
        }
        const res = await fetch("/api/builder/scores", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          return;
        }
        const json = (await res.json()) as ScoreBreakdown;
        if (!cancelled) {
          setData(json);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-surface p-5 animate-pulse">
        <div className="h-4 w-32 rounded bg-zinc-800" />
        <div className="mt-4 h-10 w-20 rounded bg-zinc-800" />
        <div className="mt-4 space-y-2">
          <div className="h-3 w-full rounded bg-zinc-800" />
          <div className="h-3 w-4/5 rounded bg-zinc-800" />
          <div className="h-3 w-3/5 rounded bg-zinc-800" />
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { scores, reasons } = data;

  return (
    <div className="rounded-xl border border-border bg-surface p-5 md:p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-primary/10 p-1.5 text-primary">
            <IconSparkles size={16} />
          </div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            Standout score
          </p>
        </div>
        <div className="text-right">
          <div className="text-3xl font-semibold tabular-nums text-foreground">
            {scores.standout}
          </div>
          <div className="text-[10px] text-muted-foreground">/ 100</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <MiniScore label="AI fluency" value={scores.ai_fluency} />
        <MiniScore label="Operator" value={scores.operator} />
        <MiniScore label="Internship" value={scores.internship_readiness} />
      </div>

      {reasons.gaps.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            3 ways to stand out this week
          </p>
          <ol className="space-y-1.5">
            {reasons.gaps.map((g, i) => (
              <li
                key={i}
                className="flex gap-2 text-sm text-foreground leading-snug"
              >
                <span className="shrink-0 text-muted-foreground">{i + 1}.</span>
                <span>{g}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function MiniScore({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-card px-2 py-2">
      <div className="text-lg font-semibold tabular-nums text-foreground">
        {value}
      </div>
      <div className="text-[9px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
    </div>
  );
}
