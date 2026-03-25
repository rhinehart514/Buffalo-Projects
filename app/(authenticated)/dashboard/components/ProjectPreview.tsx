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
  const [badgeOpen, setBadgeOpen] = useState(false);
  const [badgeCopied, setBadgeCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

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

  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("You must be signed in to export.");
        return;
      }
      const token = await currentUser.getIdToken();
      const res = await fetch("/api/export/context", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("Export failed. Please try again.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${builder.handle}-context.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  }, [builder.handle]);

  const handleBadgeCopy = useCallback(async () => {
    const badgeUrl = `${window.location.origin}/api/badge/${builder.handle}`;
    const proofUrl = `${window.location.origin}/b/${builder.handle}`;
    const markdown = `[![Built with Buffalo](${badgeUrl})](${proofUrl})`;
    try {
      await navigator.clipboard.writeText(markdown);
      setBadgeCopied(true);
      setTimeout(() => setBadgeCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy badge code.");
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
              {builder.projectTitle || "Your Project"}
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

        {/* Milestone journey — only show when there's progress to display */}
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

        {/* First-time guidance when no milestones yet */}
        {sortedMilestones.length === 0 && !builder.projectTitle && (
          <p className="text-xs text-muted-foreground">
            Add a project title and description in{" "}
            <Link
              href="/dashboard/settings"
              className="text-primary hover:text-primary/80 transition-colors"
            >
              settings
            </Link>{" "}
            to fill out this card.
          </p>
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
        <div className="flex flex-wrap items-center gap-3 pt-1">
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
          <button
            onClick={() => void handleExport()}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors disabled:opacity-50"
          >
            {exporting ? "Exporting..." : "Export"}
          </button>
          <div className="relative">
            <button
              onClick={() => setBadgeOpen(!badgeOpen)}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              Get badge
            </button>
            {badgeOpen && (
              <div className="absolute left-0 top-full mt-2 z-10 w-72 rounded-lg border border-border bg-card shadow-lg p-4 space-y-3">
                <p className="text-xs text-muted-foreground">
                  Add this badge to your README or portfolio:
                </p>
                {/* eslint-disable-next-line */}
                <img
                  src={`/api/badge/${builder.handle}`}
                  alt="Built with Buffalo badge"
                  className="h-6"
                />
                <button
                  onClick={() => void handleBadgeCopy()}
                  className="w-full rounded-lg bg-primary px-3 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all"
                >
                  {badgeCopied ? "Copied!" : "Copy markdown"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
