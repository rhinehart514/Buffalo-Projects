"use client";

import { useCallback, useEffect, useState } from "react";

import type { Builder, Week, WeeklyMilestone } from "@/types/accelerator";
import { WEEK_PROMPTS } from "@/types/accelerator";

export function WeeklyUpdates() {
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [milestones, setMilestones] = useState<WeeklyMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedWeek, setExpandedWeek] = useState<Week | null>(null);

  // Form state for active week
  const [shipped, setShipped] = useState("");
  const [learned, setLearned] = useState("");
  const [next, setNext] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const idToken = await currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${idToken}` };

      const [builderRes, milestonesRes] = await Promise.all([
        fetch("/api/builder", { headers }),
        fetch("/api/builder/milestones", { headers }),
      ]);

      const builderData = (await builderRes.json()) as {
        builder: Builder | null;
      };
      const milestonesData = (await milestonesRes.json()) as {
        milestones: WeeklyMilestone[];
      };

      setBuilder(builderData.builder);
      setMilestones(milestonesData.milestones ?? []);
    } catch (_err) {
      // fail silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleSubmit = useCallback(async () => {
    if (!builder || !shipped.trim() || !learned.trim() || !next.trim()) {
      return;
    }
    setSubmitting(true);

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/milestones", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          week: builder.currentWeek ?? 1,
          shipped,
          learned,
          next,
        }),
      });

      if (res.ok) {
        setShipped("");
        setLearned("");
        setNext("");
        await fetchData();
      }
    } finally {
      setSubmitting(false);
    }
  }, [builder, shipped, learned, next, fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
      </div>
    );
  }

  if (!builder) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center">
        <p className="text-sm text-white/40">
          Join a cohort to start tracking weekly updates.
        </p>
      </div>
    );
  }

  const completedWeeks = new Set(milestones.map((m) => m.week));
  const track = builder.track;

  return (
    <div className="space-y-4">
      {([1, 2, 3, 4, 5] as Week[]).map((week) => {
        const milestone = milestones.find((m) => m.week === week);
        const isActive =
          week === (builder.currentWeek ?? 0) && !completedWeeks.has(week);
        const isFuture =
          week > (builder.currentWeek ?? 0) && !completedWeeks.has(week);
        const isCompleted = completedWeeks.has(week);
        const isExpanded = expandedWeek === week;
        const weekPrompts = WEEK_PROMPTS[week];
        const prompt =
          track in weekPrompts
            ? weekPrompts[track as keyof typeof weekPrompts]
            : weekPrompts.builder;

        return (
          <div
            key={week}
            className={`rounded-2xl border p-5 transition-all ${
              isActive
                ? "border-blue-500/30 bg-blue-500/[0.04]"
                : isCompleted
                  ? "border-white/[0.08] bg-white/[0.02] cursor-pointer hover:border-white/15"
                  : "border-white/[0.04] bg-white/[0.01] opacity-40"
            }`}
          >
            {/* Header */}
            <button
              onClick={() =>
                !isFuture && setExpandedWeek(isExpanded ? null : week)
              }
              disabled={isFuture}
              className="w-full flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    isCompleted
                      ? "bg-emerald-500/20 text-emerald-400"
                      : isActive
                        ? "bg-blue-500/20 text-blue-400"
                        : "bg-white/5 text-white/20"
                  }`}
                >
                  {isCompleted ? "✓" : week}
                </span>
                <div>
                  <p
                    className={`text-sm font-medium ${
                      isFuture ? "text-white/20" : "text-white/70"
                    }`}
                  >
                    Week {week}: {prompt.title}
                  </p>
                  <p className="text-xs text-white/25 mt-0.5">
                    {prompt.deliverable}
                  </p>
                </div>
              </div>
              {!isFuture && (
                <span className="text-xs text-white/20">
                  {isExpanded ? "▾" : "▸"}
                </span>
              )}
            </button>

            {/* Active week form */}
            {isActive && (isExpanded || expandedWeek === null) && (
              <div className="mt-4 space-y-3 border-t border-white/[0.06] pt-4">
                <p className="text-xs text-white/30">{prompt.prompt}</p>
                <textarea
                  value={shipped}
                  onChange={(e) => setShipped(e.target.value)}
                  placeholder="What did you ship?"
                  rows={2}
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-blue-500/40 focus:outline-none resize-none"
                />
                <textarea
                  value={learned}
                  onChange={(e) => setLearned(e.target.value)}
                  placeholder="What did you learn?"
                  rows={2}
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-blue-500/40 focus:outline-none resize-none"
                />
                <textarea
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  placeholder="What's next?"
                  rows={2}
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-blue-500/40 focus:outline-none resize-none"
                />
                <button
                  onClick={() => void handleSubmit()}
                  disabled={
                    !shipped.trim() ||
                    !learned.trim() ||
                    !next.trim() ||
                    submitting
                  }
                  className="rounded-full bg-blue-500 px-5 py-2 text-sm font-medium text-white hover:brightness-110 transition-all disabled:opacity-30"
                >
                  {submitting ? "Submitting..." : "Submit milestone"}
                </button>
              </div>
            )}

            {/* Completed milestone */}
            {isCompleted && isExpanded && milestone && (
              <div className="mt-4 space-y-2 border-t border-white/[0.06] pt-4">
                <div>
                  <p className="text-[10px] font-medium text-white/25 uppercase">
                    Shipped
                  </p>
                  <p className="text-sm text-white/60">{milestone.shipped}</p>
                </div>
                <div>
                  <p className="text-[10px] font-medium text-white/25 uppercase">
                    Learned
                  </p>
                  <p className="text-sm text-white/60">{milestone.learned}</p>
                </div>
                <div>
                  <p className="text-[10px] font-medium text-white/25 uppercase">
                    Next
                  </p>
                  <p className="text-sm text-white/60">{milestone.next}</p>
                </div>
              </div>
            )}

            {/* Future locked state */}
            {isFuture && (
              <div className="mt-2">
                <p className="text-[10px] text-white/15">
                  Unlocks in week {week}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
