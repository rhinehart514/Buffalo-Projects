"use client";

import { useCallback, useEffect, useState } from "react";

import type { Week } from "@/types/accelerator";

interface WeeklyPlanProps {
  builderId: string;
  currentWeek: Week;
  hasSubmittedMilestone: boolean;
}

interface Plan {
  what: string;
  when: string;
}

function storageKey(builderId: string, week: Week): string {
  return `buffalo-plan-${builderId}-w${week}`;
}

export function WeeklyPlan({
  builderId,
  currentWeek,
  hasSubmittedMilestone,
}: WeeklyPlanProps) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [editing, setEditing] = useState(false);
  const [what, setWhat] = useState("");
  const [when, setWhen] = useState("");
  const [loaded, setLoaded] = useState(false);

  // Load plan from localStorage on mount
  useEffect(() => {
    try {
      const key = storageKey(builderId, currentWeek);
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved) as Plan;
        if (parsed.what && parsed.when) {
          setPlan(parsed);
        }
      }
    } catch (_err) {
      // localStorage unavailable or corrupt — treat as no plan
    }
    setLoaded(true);
  }, [builderId, currentWeek]);

  const handleSave = useCallback(() => {
    const trimmedWhat = what.trim();
    const trimmedWhen = when.trim();
    if (!trimmedWhat || !trimmedWhen) {
      return;
    }
    const newPlan: Plan = { what: trimmedWhat, when: trimmedWhen };
    try {
      localStorage.setItem(
        storageKey(builderId, currentWeek),
        JSON.stringify(newPlan),
      );
    } catch (_err) {
      // Storage full or unavailable — still show in-memory
    }
    setPlan(newPlan);
    setEditing(false);
  }, [what, when, builderId, currentWeek]);

  const handleEdit = useCallback(() => {
    if (plan) {
      setWhat(plan.what);
      setWhen(plan.when);
    }
    setEditing(true);
  }, [plan]);

  // Don't render until localStorage is read (avoid flash)
  if (!loaded) {
    return null;
  }

  // Hide entirely if milestone already submitted
  if (hasSubmittedMilestone) {
    return null;
  }

  // Saved state — compact reminder
  if (plan && !editing) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
        <p className="text-xs text-muted-foreground">
          <span className="text-muted-foreground">Your plan:</span> {plan.what}{" "}
          <span className="text-foreground/30">on</span> {plan.when}
        </p>
        <button
          onClick={handleEdit}
          className="shrink-0 text-[10px] text-muted-foreground hover:text-primary transition-colors ml-3"
        >
          Edit
        </button>
      </div>
    );
  }

  // Form state — input fields
  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-primary/70">
        Plan your week
      </p>

      <div className="space-y-2">
        <div>
          <label
            htmlFor="plan-what"
            className="block text-xs text-muted-foreground mb-1"
          >
            What will you ship this week?
          </label>
          <input
            id="plan-what"
            type="text"
            value={what}
            onChange={(e) => setWhat(e.target.value)}
            placeholder="e.g. Landing page with signup flow"
            className="w-full bg-transparent border-b border-border py-2 text-sm text-foreground placeholder:text-muted-foreground/30 outline-none focus:border-primary/40 transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="plan-when"
            className="block text-xs text-muted-foreground mb-1"
          >
            When specifically will you work on it?
          </label>
          <input
            id="plan-when"
            type="text"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            placeholder="e.g. Tuesday and Thursday evenings"
            className="w-full bg-transparent border-b border-border py-2 text-sm text-foreground placeholder:text-muted-foreground/30 outline-none focus:border-primary/40 transition-colors"
          />
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={!what.trim() || !when.trim()}
        className="text-sm text-primary hover:text-primary disabled:text-foreground/20 disabled:cursor-not-allowed transition-colors"
      >
        Save plan
      </button>
    </div>
  );
}
