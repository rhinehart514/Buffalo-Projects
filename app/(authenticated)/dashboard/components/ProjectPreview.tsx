"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

import type { Builder, WeeklyMilestone } from "@/types/accelerator";

interface ProjectPreviewProps {
  builder: Builder;
  milestones: WeeklyMilestone[];
}

export function ProjectPreview({ builder, milestones }: ProjectPreviewProps) {
  const [copied, setCopied] = useState(false);

  const projectUrl = builder.workspaceCode
    ? `/p/${builder.handle}`
    : null;
  const editUrl = builder.workspaceCode
    ? `/edit/${builder.workspaceCode}`
    : null;

  const sortedMilestones = [...milestones].sort((a, b) => a.week - b.week);

  const handleShare = useCallback(async () => {
    const url = `${window.location.origin}/p/${builder.handle}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback — select-and-copy not needed for modern browsers
    }
  }, [builder.handle]);

  return (
    <div className="space-y-3">
      <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
        Your Project
      </p>

      <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 space-y-5">
        {/* Project header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-white/20 uppercase tracking-wider mb-1">
              {builder.track === "builder" ? "Startup" : "Portfolio"} Project
            </p>
            <h3 className="text-lg font-semibold text-white">
              {builder.projectTitle || "Untitled Project"}
            </h3>
            {builder.projectDescription && (
              <p className="mt-1 text-sm text-white/40 line-clamp-2">
                {builder.projectDescription}
              </p>
            )}
          </div>

          {/* Publish status */}
          <div className="shrink-0">
            {builder.profilePublic ? (
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-400">
                Published
              </span>
            ) : (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-medium text-white/25">
                Draft
              </span>
            )}
          </div>
        </div>

        {/* Tags */}
        {builder.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {builder.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 text-[10px] text-white/40"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Milestone journey */}
        {sortedMilestones.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] text-white/20 uppercase tracking-wider">
              Journey
            </p>
            <div className="flex items-center gap-1">
              {([1, 2, 3, 4, 5] as const).map((week) => {
                const hasMilestone = sortedMilestones.some(
                  (m) => m.week === week,
                );
                return (
                  <div
                    key={week}
                    className={`h-2 flex-1 rounded-full transition-colors ${
                      hasMilestone
                        ? "bg-blue-500/60"
                        : "bg-white/[0.06]"
                    }`}
                  />
                );
              })}
            </div>
            <p className="text-[10px] text-white/20">
              {sortedMilestones.length} of 5 weeks completed
            </p>
          </div>
        )}

        {/* Evidence count */}
        {sortedMilestones.some(
          (m) => m.evidenceLinks && m.evidenceLinks.length > 0,
        ) && (
          <p className="text-xs text-white/25">
            {sortedMilestones.reduce(
              (acc, m) => acc + (m.evidenceLinks?.length ?? 0),
              0,
            )}{" "}
            evidence links attached
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center gap-3 pt-1">
          {editUrl && (
            <Link
              href={editUrl}
              className="inline-flex items-center gap-1.5 text-sm text-white/50 hover:text-blue-400 transition-colors"
            >
              Edit project →
            </Link>
          )}
          {projectUrl && (
            <Link
              href={projectUrl}
              className="inline-flex items-center gap-1.5 text-sm text-white/50 hover:text-blue-400 transition-colors"
            >
              Preview page →
            </Link>
          )}
          <button
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-1.5 text-sm text-white/50 hover:text-blue-400 transition-colors"
          >
            {copied ? "Copied!" : "Share"}
          </button>
        </div>
      </div>
    </div>
  );
}
