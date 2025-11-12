"use client";

import { m } from "framer-motion";
import Image from "next/image";
import { Share2, ExternalLink, Github, Play } from "@/icons";
import { Badge, Button } from "@/components/unified";
import { cn } from "@/lib/utils";
import { getStageConfig } from "@/constants/stages";
import type { Workspace } from "@/types";

export interface ProjectHeaderProps {
  workspace: Workspace;
  onShare?: () => void;
  className?: string;
}

/**
 * ProjectHeader - LinkedIn-inspired profile banner
 *
 * Design: Clean, professional header with cover image, name, one-liner, and primary CTA
 * Height: 40vh (not 60vh like old Hero)
 * Focus: Quick scan, clear action
 */
export function ProjectHeader({
  workspace,
  onShare,
  className,
}: ProjectHeaderProps) {
  const stageConfig = workspace.stage ? getStageConfig(workspace.stage) : null;
  const coverImage = workspace.assets?.coverImage;

  // Determine primary CTA
  const primaryCTA = workspace.embeds?.demo
    ? { label: "Try Demo", url: workspace.embeds.demo, icon: Play }
    : workspace.embeds?.website
      ? {
          label: "Visit Website",
          url: workspace.embeds.website,
          icon: ExternalLink,
        }
      : workspace.embeds?.github?.repoUrl
        ? {
            label: "View Code",
            url: workspace.embeds.github.repoUrl,
            icon: Github,
          }
        : null;

  return (
    <header
      className={cn(
        "relative bg-gradient-to-br from-muted/30 via-background to-muted/20",
        "border-b border-border/50",
        "overflow-hidden",
        className,
      )}
    >
      {/* Cover Image Background (subtle, not dominant) */}
      {coverImage && (
        <div className="absolute inset-0 z-0">
          <Image
            src={coverImage}
            alt=""
            fill
            className="object-cover opacity-10"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/40" />
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 mx-auto max-w-6xl px-6 py-16 md:py-20">
        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          {/* Badges Row */}
          <div className="mb-6 flex flex-wrap gap-2">
            {stageConfig && (
              <Badge className="bg-primary/90 text-primary-foreground">
                {stageConfig.label}
              </Badge>
            )}
            {workspace.buffaloAffiliated && (
              <Badge variant="secondary">🦬 Buffalo</Badge>
            )}
            {workspace.isForTwentySix && (
              <Badge className="bg-amber-500/90 text-white">
                TwentySix '25
              </Badge>
            )}
            {workspace.location && (
              <Badge variant="outline">{workspace.location}</Badge>
            )}
          </div>

          {/* Project Name */}
          <h1 className="mb-4 text-4xl font-bold tracking-tight text-foreground md:text-5xl lg:text-6xl">
            {workspace.projectName}
          </h1>

          {/* One-liner */}
          {workspace.oneLiner && (
            <p className="mb-8 max-w-3xl text-lg text-muted-foreground md:text-xl">
              {workspace.oneLiner}
            </p>
          )}

          {/* CTA Row */}
          <div className="flex flex-wrap gap-3">
            {primaryCTA && (
              <a
                href={primaryCTA.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-8 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                )}
              >
                <primaryCTA.icon className="h-4 w-4" />
                {primaryCTA.label}
              </a>
            )}

            {workspace.isPublic && onShare && (
              <Button
                variant="outline"
                size="lg"
                onClick={onShare}
                className="gap-2"
              >
                <Share2 className="h-4 w-4" />
                Share
              </Button>
            )}

            {/* Give Feedback CTA */}
            {workspace.isPublic && (
              <Button
                variant="outline"
                size="lg"
                className="gap-2"
                onClick={() => {
                  const commentsSection = document.getElementById("comments");
                  commentsSection?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                Give Feedback
              </Button>
            )}
          </div>
        </m.div>
      </div>
    </header>
  );
}
