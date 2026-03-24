"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import type { Builder, WeeklyMilestone } from "@/types/accelerator";

interface ProjectPreviewProps {
  builder: Builder;
  milestones: WeeklyMilestone[];
}

export function ProjectPreview({ builder, milestones }: ProjectPreviewProps) {
  const [copied, setCopied] = useState(false);

  const projectUrl = `/b/${builder.handle}`;
  const editUrl = builder.workspaceCode
    ? `/edit/${builder.workspaceCode}`
    : null;

  const sortedMilestones = [...milestones].sort((a, b) => a.week - b.week);

  const handleShare = useCallback(async () => {
    const url = `${window.location.origin}/b/${builder.handle}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy link. Try copying from the address bar.");
    }
  }, [builder.handle]);

  return (
    <div className="space-y-3">
      <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
        Your Project
      </p>

      <div className="rounded-xl border border-border bg-card p-6 space-y-5">
        {/* Project header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">
              {builder.track === "builder"
                ? "Startup Builder"
                : "Operator Builder"}{" "}
              Project
            </p>
            <h3 className="text-lg font-semibold text-foreground">
              {builder.projectTitle || "Untitled Project"}
            </h3>
            {builder.projectDescription && (
              <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                {builder.projectDescription}
              </p>
            )}
          </div>

          {/* Publish status */}
          <div className="shrink-0">
            {builder.profilePublic ? (
              <span className="rounded-full border border-success/30 bg-success/10 px-2.5 py-0.5 text-[10px] font-medium text-success">
                Published
              </span>
            ) : (
              <span className="rounded-full border border-border bg-input px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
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
                className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Milestone journey */}
        {sortedMilestones.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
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
                      hasMilestone ? "bg-primary/60" : "bg-secondary"
                    }`}
                  />
                );
              })}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {sortedMilestones.length} of 5 weeks completed
            </p>
          </div>
        )}

        {/* Evidence count */}
        {sortedMilestones.some(
          (m) => m.evidenceLinks && m.evidenceLinks.length > 0,
        ) && (
          <p className="text-xs text-muted-foreground">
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
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              Edit project →
            </Link>
          )}
          <Link
            href={projectUrl}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
          >
            Preview page →
          </Link>
          <button
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
          >
            {copied ? "Copied!" : "Share"}
          </button>
        </div>
      </div>
    </div>
  );
}
