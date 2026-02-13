/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-misused-promises, @typescript-eslint/no-floating-promises, curly */
"use client";
"use client";

import gsap from "gsap";
import { useEffect, useState, useRef, useCallback } from "react";

import QuestCard from "./QuestCard";
import StageTimeline from "./StageTimeline";

import { useAuthStore } from "@/stores/authStore";
import { STAGE_META } from "@/types/accelerator";
import type { Stage, StageProgress, DistributionData } from "@/types/accelerator";

export default function WorkspaceScreen() {
  const user = useAuthStore((s) => s.user);
  const [stageProgress, setStageProgress] = useState<StageProgress[]>([]);
  const [selectedStage, setSelectedStage] = useState<Stage>("problem");
  const [distribution, setDistribution] = useState<DistributionData | null>(null);
  const [loading, setLoading] = useState(true);
  const contentRef = useRef<HTMLDivElement>(null);

  const currentProgress = stageProgress.find((s) => s.stage === selectedStage);
  const isDistStage = selectedStage === "distribute" || selectedStage === "launch";

  const fetchData = useCallback(async () => {
    if (!user?.uid) return;
    try {
      const [stagesRes, distRes] = await Promise.all([
        fetch(`/api/stages?builderId=${user.uid}`),
        fetch(`/api/stages/distribution?builderId=${user.uid}`),
      ]);

      if (stagesRes.ok) {
        const stages: StageProgress[] = await stagesRes.json();
        setStageProgress(stages);
        const active = stages.find((s) => s.status === "active");
        if (active) setSelectedStage(active.stage);
      }

      if (distRes.ok) {
        setDistribution(await distRes.json());
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Animate content on stage change
  useEffect(() => {
    if (contentRef.current) {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }
      );
    }
  }, [selectedStage]);

  async function handleQuestComplete(questId: string, artifactUrl?: string) {
    if (!user?.uid) return;
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          builderId: user.uid,
          stage: selectedStage,
          questId,
          artifactUrl,
        }),
      });
      if (res.ok) {
        await fetchData();
      }
    } catch {
      // silent
    }
  }

  function handleStageSelect(stage: Stage) {
    setSelectedStage(stage);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-4 h-4 border border-blue-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  const meta = STAGE_META[selectedStage];
  const allQuestsDone = currentProgress?.quests.every((q) => q.completed) ?? false;
  const isApproved = currentProgress?.status === "complete";
  const questCount = currentProgress?.quests.length ?? 0;
  const doneCount = currentProgress?.quests.filter((q) => q.completed).length ?? 0;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-7xl mx-auto flex">
        {/* Sidebar */}
        <aside className="w-64 shrink-0 border-r border-white/5 p-6 sticky top-0 h-screen overflow-y-auto">
          <p className="font-mono text-xs text-white/40 uppercase tracking-widest mb-6">
            Stages
          </p>
          <StageTimeline
            currentStage={selectedStage}
            stageProgress={stageProgress}
            onStageSelect={handleStageSelect}
          />
        </aside>

        {/* Main content */}
        <main className="flex-1 p-8 min-h-screen">
          <div ref={contentRef}>
            {/* Stage header */}
            <div className="border-b border-white/5 pb-6 mb-6">
              <div className="flex items-center gap-3 mb-1">
                <h1 className="font-mono text-xl text-white/90">
                  {meta.label}
                </h1>
                {isApproved && (
                  <span className="text-[10px] font-mono bg-blue-500/20 text-blue-500 px-2 py-0.5">
                    APPROVED
                  </span>
                )}
              </div>
              <p className="font-mono text-xs text-white/40">{meta.week}</p>
              <p className="text-sm text-white/50 mt-2">{meta.description}</p>
              <div className="mt-3 flex items-center gap-2">
                <div className="flex-1 h-px bg-white/5 relative">
                  <div
                    className="absolute top-0 left-0 h-full bg-blue-500 transition-all duration-500"
                    style={{
                      width: questCount > 0 ? `${(doneCount / questCount) * 100}%` : "0%",
                    }}
                  />
                </div>
                <span className="font-mono text-[10px] text-white/30">
                  {doneCount}/{questCount}
                </span>
              </div>
            </div>

            {/* Quests */}
            <div className="space-y-3">
              {currentProgress?.quests.map((quest) => (
                <QuestCard
                  key={quest.id}
                  quest={quest}
                  disabled={currentProgress.status === "locked"}
                  onComplete={handleQuestComplete}
                />
              ))}
            </div>

            {/* Stage completion notice */}
            {allQuestsDone && !isApproved && currentProgress?.status === "active" && (
              <div className="mt-6 border border-blue-500/20 p-4 bg-blue-500/5">
                <p className="font-mono text-sm text-blue-500">
                  All quests complete — awaiting pod lead approval
                </p>
                <p className="text-xs text-white/40 mt-1">
                  Your pod lead will review your work and approve this stage.
                </p>
              </div>
            )}

            {/* Distribution metrics panel */}
            {isDistStage && distribution && (
              <div className="mt-8 border border-white/5 p-6">
                <p className="font-mono text-xs text-white/40 uppercase tracking-widest mb-4">
                  Distribution Metrics
                </p>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { label: "Targets", value: distribution.metrics.totalTargets },
                    { label: "Sent", value: distribution.metrics.sent },
                    { label: "Replied", value: distribution.metrics.replied },
                    { label: "Converted", value: distribution.metrics.converted },
                    { label: "Content Published", value: distribution.metrics.contentPublished },
                    { label: "Total Engagement", value: distribution.metrics.totalEngagement },
                  ].map((m) => (
                    <div key={m.label} className="border border-white/5 p-3">
                      <p className="font-mono text-2xl text-blue-500">{m.value}</p>
                      <p className="font-mono text-[10px] text-white/40 uppercase mt-1">
                        {m.label}
                      </p>
                    </div>
                  ))}
                </div>
                {distribution.lane && (
                  <div className="mt-4 flex items-center gap-2">
                    <span className="font-mono text-xs text-white/40">Lane:</span>
                    <span className="font-mono text-xs text-blue-500 uppercase">
                      {distribution.lane}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
