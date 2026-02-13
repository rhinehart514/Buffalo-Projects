"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type {
  Builder,
  StageProgress,
  Submission,
  DistributionData,
} from "@/types/accelerator";
import { STAGE_ORDER, STAGE_META } from "@/types/accelerator";

gsap.registerPlugin(ScrollTrigger);

interface Props {
  builder: Builder;
  stages: StageProgress[];
  submissions: Submission[];
  distribution: DistributionData | null;
}

function StageNode({
  stage,
  progress,
}: {
  stage: (typeof STAGE_ORDER)[number];
  progress: StageProgress | undefined;
}) {
  const meta = STAGE_META[stage];
  const status = progress?.status ?? "locked";
  const completedQuests =
    progress?.quests.filter((q) => q.completed).length ?? 0;
  const totalQuests = progress?.quests.length ?? 0;

  return (
    <div
      className={`stage-node border-l-2 pl-6 py-4 ${
        status === "complete"
          ? "border-[hsl(217,91%,60%)] opacity-100"
          : status === "active"
          ? "border-[hsl(217,91%,60%)] opacity-100"
          : "border-white/10 opacity-40"
      }`}
    >
      <div className="flex items-center gap-3 mb-1">
        <div
          className={`w-3 h-3 rounded-full ${
            status === "complete"
              ? "bg-[hsl(217,91%,60%)]"
              : status === "active"
              ? "bg-[hsl(217,91%,60%)] animate-pulse"
              : "bg-white/20"
          }`}
        />
        <span className="text-xs text-white/40 font-mono">{meta.week}</span>
      </div>
      <h3 className="text-lg font-semibold text-white">{meta.label}</h3>
      <p className="text-sm text-white/50 mt-1">{meta.description}</p>
      {status !== "locked" && totalQuests > 0 && (
        <div className="mt-2 flex items-center gap-2">
          <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-[hsl(217,91%,60%)] rounded-full transition-all"
              style={{
                width: `${(completedQuests / totalQuests) * 100}%`,
              }}
            />
          </div>
          <span className="text-xs text-white/40 font-mono">
            {completedQuests}/{totalQuests}
          </span>
        </div>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="border border-white/10 rounded-lg p-4">
      <div className="text-2xl font-bold text-[hsl(217,91%,60%)]">{value}</div>
      <div className="text-xs text-white/40 mt-1">{label}</div>
    </div>
  );
}

export function BuilderProfile({
  builder,
  stages,
  submissions,
  distribution,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    gsap.fromTo(
      containerRef.current.querySelectorAll(".animate-in"),
      { opacity: 0, y: 20 },
      {
        opacity: 1,
        y: 0,
        stagger: 0.08,
        duration: 0.6,
        ease: "power3.out",
      }
    );
  }, []);

  const stageMap = new Map(stages.map((s) => [s.stage, s]));
  const currentMeta = STAGE_META[builder.currentStage];
  const completedStages = stages.filter((s) => s.status === "complete").length;

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-black text-white px-6 py-16 max-w-3xl mx-auto"
    >
      {/* Header */}
      <div className="animate-in mb-12">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-xs font-mono text-[hsl(217,91%,60%)] px-2 py-1 border border-[hsl(217,91%,60%)]/30 rounded">
            {builder.track === "pre-builder" ? "Pre-Builder" : "Active Founder"}
          </span>
          <span className="text-xs font-mono text-white/30">
            Spring 2026
          </span>
        </div>
        <h1 className="text-4xl font-bold tracking-tight">{builder.name}</h1>
        {builder.projectTitle && (
          <p className="text-xl text-white/60 mt-2">
            Building{" "}
            <span className="text-[hsl(217,91%,60%)]">
              {builder.projectTitle}
            </span>
          </p>
        )}
        {builder.bio && (
          <p className="text-white/40 mt-3 max-w-xl">{builder.bio}</p>
        )}
        {builder.socialLinks && (
          <div className="flex gap-4 mt-4">
            {builder.socialLinks.twitter && (
              <a
                href={`https://twitter.com/${builder.socialLinks.twitter}`}
                className="text-sm text-white/30 hover:text-[hsl(217,91%,60%)] transition"
                target="_blank"
                rel="noopener noreferrer"
              >
                Twitter
              </a>
            )}
            {builder.socialLinks.linkedin && (
              <a
                href={builder.socialLinks.linkedin}
                className="text-sm text-white/30 hover:text-[hsl(217,91%,60%)] transition"
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
              </a>
            )}
            {builder.socialLinks.github && (
              <a
                href={`https://github.com/${builder.socialLinks.github}`}
                className="text-sm text-white/30 hover:text-[hsl(217,91%,60%)] transition"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </a>
            )}
            {builder.socialLinks.website && (
              <a
                href={builder.socialLinks.website}
                className="text-sm text-white/30 hover:text-[hsl(217,91%,60%)] transition"
                target="_blank"
                rel="noopener noreferrer"
              >
                Website
              </a>
            )}
          </div>
        )}
      </div>

      {/* Current Stage */}
      <div className="animate-in mb-12 p-6 border border-white/10 rounded-lg">
        <div className="text-xs text-white/30 font-mono mb-2">
          CURRENTLY AT
        </div>
        <div className="text-xl font-semibold">{currentMeta.label}</div>
        <div className="text-sm text-white/40 mt-1">
          {currentMeta.description}
        </div>
        <div className="text-xs text-white/20 font-mono mt-3">
          {completedStages} of {STAGE_ORDER.length} stages complete
        </div>
      </div>

      {/* Distribution Metrics */}
      {distribution && distribution.metrics.totalTargets > 0 && (
        <div className="animate-in mb-12">
          <h2 className="text-xs text-white/30 font-mono mb-4">
            DISTRIBUTION
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <MetricCard
              label="Targets"
              value={distribution.metrics.totalTargets}
            />
            <MetricCard label="Sent" value={distribution.metrics.sent} />
            <MetricCard label="Replied" value={distribution.metrics.replied} />
            <MetricCard
              label="Converted"
              value={distribution.metrics.converted}
            />
          </div>
          {distribution.lane && (
            <div className="mt-3 text-sm text-white/40">
              Growth lane:{" "}
              <span className="text-[hsl(217,91%,60%)]">
                {distribution.lane}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Stage Timeline */}
      <div className="animate-in mb-12">
        <h2 className="text-xs text-white/30 font-mono mb-4">JOURNEY</h2>
        <div className="space-y-0">
          {STAGE_ORDER.map((stage) => (
            <StageNode
              key={stage}
              stage={stage}
              progress={stageMap.get(stage)}
            />
          ))}
        </div>
      </div>

      {/* Recent Submissions */}
      {submissions.length > 0 && (
        <div className="animate-in mb-12">
          <h2 className="text-xs text-white/30 font-mono mb-4">
            RECENT WORK
          </h2>
          <div className="space-y-4">
            {submissions.slice(0, 5).map((sub) => (
              <div
                key={sub.id}
                className="border border-white/10 rounded-lg p-4"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono text-[hsl(217,91%,60%)]">
                    {STAGE_META[sub.stage]?.label ?? sub.stage}
                  </span>
                  <span className="text-xs text-white/20">
                    Week {sub.week}
                  </span>
                </div>
                <h3 className="font-medium">{sub.title}</h3>
                <p className="text-sm text-white/40 mt-1 line-clamp-3">
                  {sub.content}
                </p>
                {sub.url && (
                  <a
                    href={sub.url}
                    className="text-sm text-[hsl(217,91%,60%)] hover:underline mt-2 inline-block"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View →
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="animate-in text-center text-white/20 text-sm pt-12 border-t border-white/5">
        <a href="/" className="hover:text-[hsl(217,91%,60%)] transition">
          Buffalo Projects
        </a>{" "}
        · Spring 2026
      </div>
    </div>
  );
}
