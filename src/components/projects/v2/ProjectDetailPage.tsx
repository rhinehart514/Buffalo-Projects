"use client";

import { useState } from "react";
import { toast } from "sonner";
import dynamic from "next/dynamic";

import { ProjectHeader } from "./ProjectHeader";
import { ProjectQuickInfo } from "./ProjectQuickInfo";
import { ProjectActivity } from "./ProjectActivity";
import { ProjectAbout } from "./ProjectAbout";
import { ProjectStrategy } from "./ProjectStrategy";
import { ProjectShowcase } from "./ProjectShowcase";
import { ProjectCredibility } from "./ProjectCredibility";

import type { Workspace } from "@/types";

// Lazy load comments for better performance
const CommentThread = dynamic(
  () =>
    import("@/components/comments/CommentThread").then((m) => ({
      default: m.CommentThread,
    })),
  { ssr: false },
);

export interface ProjectDetailPageV2Props {
  workspace: Workspace;
  currentUserId?: string;
  showMinimal?: boolean;
}

/**
 * ProjectDetailPage v2 - Complete Rebuild
 *
 * Design: LinkedIn-inspired professional project portfolio
 * Architecture: Component-based with progressive enhancement
 * Layout: Header → QuickInfo → About → Activity → Strategy → Showcase → Credibility → Comments
 *
 * Key Changes from v1:
 * - Compact header (40vh not 60vh)
 * - At-a-glance summary card
 * - Prominent activity timeline
 * - Expanded BMC by default
 * - Merged gallery + demos
 * - Social proof section
 * - No redundant content
 */
export function ProjectDetailPageV2({
  workspace,
  currentUserId,
  showMinimal = false,
}: ProjectDetailPageV2Props) {
  const [_commentCount, setCommentCount] = useState(
    workspace.commentCount || 0,
  );

  // Share handler
  const handleShare = async () => {
    const url = `${window.location.origin}/p/${workspace.slug}`;
    const text = `Check out ${workspace.projectName} on Buffalo Projects`;

    if (navigator.share) {
      try {
        await navigator.share({ title: workspace.projectName, text, url });
      } catch (_error) {
        // User cancelled or error occurred - silently ignore
      }
    } else {
      // Fallback: copy to clipboard
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard!");
    }
  };

  // Progressive enhancement checks
  const hasActivity =
    (workspace.updates && workspace.updates.length > 0) ||
    (workspace.milestones && workspace.milestones.length > 0) ||
    (workspace.pivots && workspace.pivots.length > 0);

  const hasDescription = Boolean(
    workspace.description ||
      workspace.projectDescription ||
      workspace.problemStatement,
  );

  const hasBMC = Boolean(
    workspace.bmcData &&
      Object.keys(workspace.bmcData).some((key) => {
        const content =
          workspace.bmcData[key as keyof typeof workspace.bmcData];
        return content && String(content).trim().length > 0;
      }),
  );

  const showComments = workspace.isPublic && !showMinimal;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header - LinkedIn-style banner */}
      <ProjectHeader
        workspace={workspace}
        onShare={() => {
          void handleShare();
        }}
      />

      {/* Quick Info - At-a-glance summary */}
      <ProjectQuickInfo workspace={workspace} />

      {/* Main Content - Structured sections */}
      <main className="relative">
        {/* About Section - Project description */}
        {hasDescription && <ProjectAbout workspace={workspace} />}

        {/* Activity Timeline - Show progress/evolution */}
        {hasActivity && <ProjectActivity workspace={workspace} />}

        {/* Strategy - Business Model Canvas */}
        {hasBMC && <ProjectStrategy workspace={workspace} />}

        {/* Showcase - Visuals + Demos */}
        <ProjectShowcase workspace={workspace} />

        {/* Credibility - Social proof */}
        <ProjectCredibility workspace={workspace} />

        {/* Comments - Community feedback (when enabled) */}
        {showComments && (
          <section
            id="comments"
            className="border-b border-border/40 bg-muted/5 py-12 md:py-16"
          >
            <div className="mx-auto max-w-4xl px-6">
              <h2 className="mb-8 text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                Feedback & Discussion
              </h2>
              <CommentThread
                projectId={workspace.code}
                currentUserId={currentUserId ?? undefined}
                onCountChange={setCommentCount}
              />
            </div>
          </section>
        )}
      </main>

      {/* Footer - Minimal metadata */}
      <footer className="border-t border-border/40 bg-card py-8">
        <div className="mx-auto max-w-4xl px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
            <div className="flex flex-wrap gap-4">
              {workspace.createdAt && (
                <span>
                  Created{" "}
                  {new Date(workspace.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              )}
              {workspace.lastModified && (
                <span>
                  Updated{" "}
                  {new Date(workspace.lastModified).toLocaleDateString(
                    "en-US",
                    {
                      month: "short",
                      year: "numeric",
                    },
                  )}
                </span>
              )}
            </div>
            <div className="font-mono text-xs">{workspace.code}</div>
          </div>
          <div className="mt-4 text-center text-xs text-muted-foreground">
            <a href="/" className="hover:text-foreground transition-colors">
              Built with Buffalo Projects
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
