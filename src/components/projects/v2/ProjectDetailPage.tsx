"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { toast } from "sonner";

import { EvidenceDocuments } from "./EvidenceDocuments";
import { GitHubStats } from "./GitHubStats";
import { ImpactMetrics } from "./ImpactMetrics";
import { MilestonesTimeline } from "./MilestonesTimeline";
import { ProjectAbout } from "./ProjectAbout";
import { ProjectCommunity } from "./ProjectCommunity";
import { ProjectHeader } from "./ProjectHeader";
import { ProjectShowcase } from "./ProjectShowcase";
import { TechStack } from "./TechStack";
// Removed: ProjectQuickInfo (too metrics-focused), ProjectActivity (too LinkedIn), ProjectCredibility (too resume-like), ProjectStrategy (too workspace-focused)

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
 * ProjectDetailPage v2 - Portfolio Showcase
 *
 * Design: "Check out what I built!" - authentic, portfolio-first, story-driven
 * Philosophy: Show the project, not the resume. Connect builders, not impress recruiters.
 * Layout: Header (with prominent CTAs) → About (Story) → Showcase (Visuals) → Community → Comments
 *
 * Key Principles:
 * - STORY FIRST: Problem → Solution → Why it matters (position #2)
 * - VISUAL SHOWCASE: Screenshots/demo/links after story (position #3)
 * - COMMUNITY FOCUSED: "Try this / Join me" not "Hire me"
 * - AUTHENTIC: Challenges, learnings, human tone
 * - ACTION ORIENTED: Clear CTAs for contribution/collaboration
 * - PORTFOLIO STYLE: No workspace artifacts (BMC hidden)
 */
export function ProjectDetailPageV2({
  workspace,
  currentUserId,
  showMinimal = false,
}: ProjectDetailPageV2Props) {
  const [_commentCount, setCommentCount] = useState(
    workspace.commentCount || 0,
  );

  // Determine if current user is the owner
  const isOwner = Boolean(currentUserId && workspace.userId === currentUserId);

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

  // Progressive enhancement - only show sections with content
  const hasDescription = Boolean(
    workspace.description ||
      workspace.projectDescription ||
      workspace.problemStatement,
  );

  // Check if sections have actual content to display
  const hasEvidence =
    (workspace.documents || []).filter((doc) => doc.type !== "image").length >
    0;
  const hasImpact = Boolean(
    workspace.users || workspace.revenue || workspace.waitlistCount,
  );
  const hasShowcase = Boolean(
    (workspace.documents || []).some((doc) => doc.type === "image") ||
      workspace.embeds?.demo ||
      workspace.embeds?.website,
  );
  const hasTechStack =
    workspace.techStack && workspace.techStack.length > 0;
  const hasGitHub = Boolean(workspace.githubStats);
  const hasMilestones =
    workspace.milestones && workspace.milestones.length > 0;

  const showComments = workspace.isPublic && !showMinimal;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header - Project name + one-liner */}
      <ProjectHeader
        workspace={workspace}
        onShare={() => {
          void handleShare();
        }}
      />

      {/* Main Content - Portfolio showcase: Story → Evidence → Impact → Visuals → Tech → Milestones → Community */}
      <main className="relative">
        {/* Story FIRST - Problem → Solution → Why it matters */}
        {hasDescription && <ProjectAbout workspace={workspace} />}

        {/* Evidence Documents - Only show if documents exist */}
        {hasEvidence && (
          <EvidenceDocuments workspace={workspace} isOwner={isOwner} />
        )}

        {/* Impact Metrics - Only show if metrics exist */}
        {hasImpact && <ImpactMetrics workspace={workspace} isOwner={isOwner} />}

        {/* Visual Showcase - Only show if images/demo/links exist */}
        {hasShowcase && (
          <ProjectShowcase workspace={workspace} isOwner={isOwner} />
        )}

        {/* Tech Stack - Only show if tech stack exists */}
        {hasTechStack && <TechStack workspace={workspace} isOwner={isOwner} />}

        {/* GitHub Stats - Only show if connected */}
        {hasGitHub && <GitHubStats workspace={workspace} isOwner={isOwner} />}

        {/* Milestones Timeline - Only show if milestones exist */}
        {hasMilestones && (
          <MilestonesTimeline workspace={workspace} isOwner={isOwner} />
        )}

        {/* Community - Always show (has Asks/Gives which are core to the platform) */}
        <ProjectCommunity workspace={workspace} isOwner={isOwner} />

        {/* Comments - Community feedback (when enabled) */}
        {showComments && (
          <section
            id="comments"
            className="border-b border-white/[0.06] bg-white/[0.01] py-16 md:py-20"
          >
            <div className="mx-auto max-w-4xl px-6">
              <h2 className="mb-12 text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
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
      <footer className="border-t border-white/[0.05] bg-black py-12">
        <div className="mx-auto max-w-4xl px-6">
          <div className="flex flex-wrap items-center justify-between gap-6 text-sm text-muted-foreground font-light">
            <div className="flex flex-wrap gap-6">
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
            <div className="font-mono text-xs opacity-50">{workspace.code}</div>
          </div>
          <div className="mt-6 text-center text-xs text-muted-foreground">
            <a
              href="/"
              className="hover:text-foreground transition-colors duration-200"
            >
              Built with Buffalo Projects
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
