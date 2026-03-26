"use client";

import { m } from "framer-motion";

import { staggerContainer } from "@/lib/animations";
import type { WorkEntry } from "@/types/accelerator";

interface ActivityStreakProps {
  workEntries: WorkEntry[];
}

export function ActivityStreak({ workEntries }: ActivityStreakProps) {
  const today = new Date();
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (29 - i));
    return d.toISOString().slice(0, 10);
  });

  const counts = new Map<string, number>();
  for (const entry of workEntries) {
    counts.set(entry.dateKey, (counts.get(entry.dateKey) ?? 0) + 1);
  }

  let currentStreak = 0;
  for (const day of [...days].reverse()) {
    if (counts.has(day)) {
      currentStreak++;
    } else {
      break;
    }
  }

  let longestStreak = 0;
  let tempStreak = 0;
  for (const day of days) {
    if (counts.has(day)) {
      tempStreak++;
      longestStreak = Math.max(longestStreak, tempStreak);
    } else {
      tempStreak = 0;
    }
  }

  function getIntensity(count: number): string {
    if (count === 0) {
      return "bg-muted-foreground/10";
    }
    if (count === 1) {
      return "bg-emerald-500/40";
    }
    if (count <= 3) {
      return "bg-emerald-500/70";
    }
    return "bg-emerald-500";
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <m.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="flex items-center gap-1 mb-3"
        aria-label={`Activity over 30 days: current streak ${currentStreak} day${currentStreak !== 1 ? "s" : ""}, longest streak ${longestStreak} day${longestStreak !== 1 ? "s" : ""}`}
      >
        {days.map((day) => (
          <m.div
            key={day}
            variants={{
              initial: { opacity: 0, scale: 0.5 },
              animate: { opacity: 1, scale: 1 },
            }}
            transition={{ duration: 0.1 }}
            className={`h-3 flex-1 rounded-sm ${getIntensity(counts.get(day) ?? 0)}`}
            title={`${day}: ${counts.get(day) ?? 0} entries`}
          />
        ))}
      </m.div>
      <div className="flex items-center gap-4">
        <p className="text-xs text-muted-foreground">
          Current streak:{" "}
          <span className="text-foreground font-semibold">
            {currentStreak} day{currentStreak !== 1 ? "s" : ""}
          </span>
        </p>
        <p className="text-xs text-muted-foreground">
          Longest:{" "}
          <span className="text-foreground font-semibold">
            {longestStreak} day{longestStreak !== 1 ? "s" : ""}
          </span>
        </p>
      </div>
    </div>
  );
}
