"use client";

import { toast } from "sonner";

import { Badge, Button, LegacyButton } from "@/components/unified";
import { StageProgressBar } from "@/components/workspace/StageProgressBar";
import { getStageConfig } from "@/constants/stages";
import {
  ArrowLeft,
  MapPin,
  Circle,
  ExternalLink,
  Github,
  Share2,
  Globe,
} from "@/icons";
import { cn } from "@/lib/utils";
import { PROJECT_PAGE } from "@/tokens/semantic/project-page";
import type { Workspace } from "@/types";


/**
 * ProjectHero Component
 *
 * Dramatic, visual-first hero section.
 * - Optional cover image overlay
 * - Large typography (4xl → 7xl)
 * - Primary action buttons
 * - Stage progress timeline
 */

export interface ProjectHeroProps {
  workspace: Workspace;
  onBack?: () => void;
  metadata?: {
    updatedDate?: string;
    views?: number;
    appreciations?: number;
  };
  showCoverImage?: boolean;
  showStageProgress?: boolean;
  showActions?: boolean;
  className?: string;
}

export function ProjectHero({
  workspace,
  onBack,
  metadata,
  showCoverImage = true,
  showStageProgress = true,
  showActions = true,
  className,
}: ProjectHeroProps) {
  const stageConfig = workspace.stage ? getStageConfig(workspace.stage) : null;
  const isBuffaloAffiliated = Boolean(
    workspace.buffaloAffiliated || workspace.location === "buffalo",
  );
  const locationLabel =
    workspace.location === "buffalo"
      ? "Buffalo, NY"
      : workspace.location === "remote"
        ? "Remote"
        : null;
  const oneLiner =
    workspace.oneLiner || workspace.description || workspace.projectDescription;

  // Primary actions
  const primaryActions = [];
  if (workspace.embeds?.demo) {
    primaryActions.push({
      label: "View Demo",
      url: workspace.embeds.demo,
      icon: ExternalLink,
      variant: "default" as const,
    });
  }
  if (workspace.embeds?.github?.repoUrl) {
    primaryActions.push({
      label: "View Source",
      url: workspace.embeds.github.repoUrl,
      icon: Github,
      variant: "outline" as const,
    });
  }
  if (workspace.embeds?.website) {
    primaryActions.push({
      label: "Visit Website",
      url: workspace.embeds.website,
      icon: Globe,
      variant: "outline" as const,
    });
  }

  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({ title: workspace.projectName, url: window.location.href })
        .catch(() => {
          void navigator.clipboard.writeText(window.location.href);
          toast.success("Link copied");
        });
    } else {
      void navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied");
    }
  };

  return (
    <section
      className={cn(
        "relative overflow-hidden",
        PROJECT_PAGE.hero.minHeight,
        className,
      )}
    >
      {/* Cover Image Background */}
      {showCoverImage && workspace.assets?.coverImage && (
        <>
          <div className="absolute inset-0">
            <img
              src={workspace.assets.coverImage}
              alt=""
              className="h-full w-full object-cover"
            />
          </div>
          <div
            className="absolute inset-0"
            style={{ backgroundColor: PROJECT_PAGE.hero.coverOverlay }}
          />
        </>
      )}

      {/* Gradient Background (fallback or overlay) */}
      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-b",
          !workspace.assets?.coverImage && "from-muted/30 to-background",
        )}
      />

      {/* Content */}
      <div className="relative z-10 flex min-h-[60vh] flex-col justify-center">
        <div
          className={cn(
            PROJECT_PAGE.section.maxWidth,
            "mx-auto w-full",
            PROJECT_PAGE.section.padding.desktop,
            `${PROJECT_PAGE.breakpoints.md}${PROJECT_PAGE.section.padding.mobile}`,
            "py-16",
          )}
        >
          {/* Header Row */}
          <div className="mb-8 flex items-center justify-between">
            {onBack && (
              <Button variant="ghost" size="sm" onClick={onBack}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            )}
            {metadata && (
              <div className="flex gap-3 text-xs text-muted-foreground">
                {metadata.updatedDate && <span>{metadata.updatedDate}</span>}
                {metadata.views !== undefined && (
                  <span>{metadata.views} views</span>
                )}
                {metadata.appreciations !== undefined && (
                  <span>{metadata.appreciations} appreciations</span>
                )}
              </div>
            )}
          </div>

          {/* Badges */}
          <div className="mb-6 flex flex-wrap gap-2">
            {stageConfig && (
              <Badge className="bg-primary/90">
                <Circle className="mr-1 h-3 w-3 fill-current" />
                {stageConfig.label}
              </Badge>
            )}
            {isBuffaloAffiliated && (
              <Badge variant="secondary">🦬 Buffalo</Badge>
            )}
            {locationLabel && (
              <Badge variant="outline">
                <MapPin className="mr-1 h-3 w-3" />
                {locationLabel}
              </Badge>
            )}
          </div>

          {/* Title - Dramatic Typography */}
          <h1
            className={cn(
              PROJECT_PAGE.hero.title.mobile,
              PROJECT_PAGE.breakpoints.sm + PROJECT_PAGE.hero.title.tablet,
              PROJECT_PAGE.breakpoints.lg + PROJECT_PAGE.hero.title.desktop,
              PROJECT_PAGE.breakpoints.xl + PROJECT_PAGE.hero.title.large,
              PROJECT_PAGE.hero.title.weight,
              PROJECT_PAGE.hero.title.tracking,
              PROJECT_PAGE.hero.title.leading,
              "mb-6 text-foreground",
            )}
          >
            {workspace.projectName || "Untitled Project"}
          </h1>

          {/* One-liner - Subtitle */}
          {oneLiner && (
            <p
              className={cn(
                PROJECT_PAGE.hero.subtitle.mobile,
                PROJECT_PAGE.breakpoints.lg +
                  PROJECT_PAGE.hero.subtitle.desktop,
                PROJECT_PAGE.hero.subtitle.weight,
                PROJECT_PAGE.hero.subtitle.leading,
                "mb-8 max-w-3xl text-muted-foreground",
              )}
            >
              {oneLiner}
            </p>
          )}

          {/* Primary Actions */}
          {showActions && primaryActions.length > 0 && (
            <div className="mb-8 flex flex-wrap gap-3">
              {primaryActions.map((action) => (
                <LegacyButton
                  key={action.url}
                  variant={action.variant}
                  size="lg"
                  asChild
                >
                  <a
                    href={action.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <action.icon className="mr-2 h-5 w-5" />
                    {action.label}
                  </a>
                </LegacyButton>
              ))}
              <Button variant="ghost" size="lg" onClick={handleShare}>
                <Share2 className="mr-2 h-5 w-5" />
                Share
              </Button>
            </div>
          )}

          {/* Stage Progress */}
          {showStageProgress && workspace.stage && (
            <div className="mt-12">
              <StageProgressBar
                currentStage={workspace.stage}
                size="lg"
                showLabels={true}
                className="max-w-4xl"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
