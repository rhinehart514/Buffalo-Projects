"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ProjectAbout } from "./ProjectAbout";
import { ProjectBMC } from "./ProjectBMC";
import { ProjectGallery } from "./ProjectGallery";
import { ProjectHero } from "./ProjectHero";
import { ProjectLinks } from "./ProjectLinks";
import { ProjectStats } from "./ProjectStats";


import { PROJECT_PAGE } from "@/tokens/semantic/project-page";
import type { Workspace } from "@/types";

// Lazy load comments for better performance
const CommentThread = dynamic(
  () =>
    import("@/components/comments/CommentThread").then((m) => ({
      default: m.CommentThread,
    })),
  { ssr: false },
);

/**
 * ProjectDetailPage Component
 *
 * Master container for project detail/showcase pages.
 * Implements progressive enhancement: sections only render if data exists.
 *
 * Visual Hierarchy:
 * 1. Hero (always) - dramatic, visual-first
 * 2. Stats Bar (if stats exist)
 * 3. Links (if external links exist)
 * 4. Gallery (if images exist)
 * 5. About (if description exists)
 * 6. Comments (if public)
 * 7. Footer (always)
 *
 * More content = richer display (progressive enhancement tiers)
 */

export interface ProjectDetailPageProps {
  workspace: Workspace;
  showMinimal?: boolean;
  currentUserId?: string;
}

export function ProjectDetailPage({
  workspace,
  showMinimal = false,
  currentUserId,
}: ProjectDetailPageProps) {
  const router = useRouter();
  const [commentCount, setCommentCount] = useState(workspace.commentCount || 0);

  // Progressive enhancement checks
  const hasLinks = Boolean(
    workspace.embeds?.website ||
      workspace.embeds?.demo ||
      workspace.embeds?.github?.repoUrl ||
      workspace.embeds?.pitch ||
      workspace.embeds?.figma?.url ||
      workspace.embeds?.youtube?.url,
  );

  const hasGallery = Boolean(
    workspace.assets?.coverImage ||
      (workspace.assets?.screenshots &&
        workspace.assets.screenshots.length > 0) ||
      (workspace.documents &&
        workspace.documents.some((doc) => doc.type === "image")),
  );

  const hasStats = Boolean(
    (workspace.views && workspace.views > 0) ||
      (workspace.appreciations && workspace.appreciations > 0) ||
      (commentCount && commentCount > 0) ||
      (workspace.pivots && workspace.pivots.length > 0) ||
      workspace.createdAt ||
      (workspace.githubStats?.stars && workspace.githubStats.stars > 0),
  );

  const hasDescription = Boolean(
    workspace.description || workspace.projectDescription,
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

  // Metadata for hero
  const metadata = {
    updatedDate: workspace.lastModified
      ? `Updated ${new Date(workspace.lastModified).toLocaleDateString()}`
      : undefined,
    views: workspace.views,
    appreciations: workspace.appreciations,
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Hero Section - Always visible, dramatic impact */}
      <ProjectHero
        workspace={workspace}
        onBack={() => router.back()}
        metadata={metadata}
        showCoverImage={true}
        showStageProgress={Boolean(workspace.stage)}
        showActions={true}
      />

      {/* Stats Bar - Shows if any stats exist */}
      {hasStats && (
        <ProjectStats workspace={workspace} commentCount={commentCount} />
      )}

      {/* Main Content Container */}
      <div className={PROJECT_PAGE.section.spacing}>
        {/* Link Preview Cards - Shows if external links exist */}
        {hasLinks && <ProjectLinks workspace={workspace} />}

        {/* Visual Gallery - Shows if images exist */}
        {hasGallery && (
          <ProjectGallery workspace={workspace} className="mt-16" />
        )}

        {/* About Section - Shows if description exists */}
        {hasDescription && (
          <ProjectAbout workspace={workspace} className="mt-16" />
        )}

        {/* Business Model Canvas - Shows if BMC data exists */}
        {hasBMC && <ProjectBMC workspace={workspace} className="mt-16" />}

        {/*
          TODO: Additional sections to add later:
          - ProjectUpdates (timeline of updates)
          - ProjectDocuments (supporting docs)
          - ProjectTeam (team members)
        */}
      </div>

      {/* Comments Section - Full width, shows if public */}
      {showComments && (
        <section className="mt-24 border-t border-border bg-muted/5">
          <div
            className={`${PROJECT_PAGE.section.maxWidth} mx-auto py-16 ${PROJECT_PAGE.section.padding.desktop} ${PROJECT_PAGE.breakpoints.md}${PROJECT_PAGE.section.padding.mobile}`}
          >
            <h2
              className={`${PROJECT_PAGE.section.header.size} ${PROJECT_PAGE.section.header.tracking} ${PROJECT_PAGE.section.header.transform} ${PROJECT_PAGE.section.header.weight} ${PROJECT_PAGE.section.header.color} mb-8`}
            >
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

      {/* Footer - Always visible, subtle metadata */}
      <footer className="mt-24 border-t border-border bg-muted/5 backdrop-blur-sm">
        <div
          className={`${PROJECT_PAGE.section.maxWidth} mx-auto flex flex-wrap items-center justify-between gap-4 py-6 ${PROJECT_PAGE.section.padding.desktop} ${PROJECT_PAGE.breakpoints.md}${PROJECT_PAGE.section.padding.mobile} text-xs text-muted-foreground`}
        >
          <div className="flex flex-wrap items-center gap-4">
            {workspace.createdAt && (
              <span>
                Created {new Date(workspace.createdAt).toLocaleDateString()}
              </span>
            )}
            {workspace.lastModified && (
              <span>
                Modified {new Date(workspace.lastModified).toLocaleDateString()}
              </span>
            )}
            {workspace.versions && workspace.versions.length > 0 && (
              <span>{workspace.versions.length} versions</span>
            )}
          </div>
          <div className="font-mono text-muted-foreground/70">
            {workspace.code}
          </div>
        </div>
      </footer>
    </div>
  );
}
