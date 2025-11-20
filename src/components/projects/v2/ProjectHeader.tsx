"use client";

import Image from "next/image";

import { Badge } from "@/components/unified";
import { getStageConfig } from "@/constants/stages";
import { ExternalLink, Github, Play } from "@/icons";
import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";

export interface ProjectHeaderProps {
  workspace: Workspace;
  onShare?: () => void;
  className?: string;
}

/**
 * ProjectHeader - YC-style minimal header
 * No social features, just info and CTAs
 */
export function ProjectHeader({
  workspace,
  className,
}: ProjectHeaderProps) {
  const stageConfig = workspace.stage ? getStageConfig(workspace.stage) : null;
  const coverImage = workspace.assets?.coverImage;

  // Support both 'asks' (new) and 'lookingFor' (deprecated)
  const asks = workspace.asks || workspace.lookingFor;
  const gives = workspace.gives;

  // Deduplicate Demo/Website - only show Website if different
  const demoUrl = workspace.embeds?.demo;
  const websiteUrl = workspace.embeds?.website;
  const showWebsite = websiteUrl && websiteUrl !== demoUrl;

  return (
    <header
      className={cn(
        "relative bg-background border-b border-border",
        className,
      )}
    >
      {/* Subtle cover image if exists */}
      {coverImage && (
        <div className="absolute inset-0 z-0">
          <Image
            src={coverImage}
            alt=""
            fill
            className="object-cover opacity-10"
            priority
          />
        </div>
      )}

      {/* Content - Tight padding */}
      <div className="relative z-10 mx-auto max-w-5xl px-6 py-6 md:py-8">
        {/* Top row: Stage + Tags inline */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {stageConfig && (
            <Badge variant="outline" className="text-xs font-medium">
              {stageConfig.label}
            </Badge>
          )}
          {workspace.buffaloAffiliated && (
            <Badge variant="secondary" className="text-xs">
              🦬 Buffalo
            </Badge>
          )}
          {workspace.isForTwentySix && (
            <Badge className="bg-amber-500 text-white text-xs">
              26
            </Badge>
          )}
          {workspace.tags?.slice(0, 2).map((tag, i) => (
            <Badge key={i} variant="outline" className="text-xs font-normal">
              {tag}
            </Badge>
          ))}
        </div>

        {/* Project Name */}
        <h1 className="mb-2 text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          {workspace.projectName}
        </h1>

        {/* One-liner */}
        {workspace.oneLiner && (
          <p className="mb-4 max-w-2xl text-sm text-muted-foreground md:text-base">
            {workspace.oneLiner}
          </p>
        )}

        {/* CTAs + Creator - Single row */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {demoUrl && (
            <a
              href={demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Play className="h-3 w-3" />
              Demo
            </a>
          )}

          {showWebsite && (
            <a
              href={websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
            >
              <ExternalLink className="h-3 w-3" />
              Website
            </a>
          )}

          {workspace.embeds?.github?.repoUrl && (
            <a
              href={workspace.embeds.github.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
            >
              <Github className="h-3 w-3" />
              Code
            </a>
          )}

          {/* Separator */}
          {(demoUrl || showWebsite || workspace.embeds?.github?.repoUrl) && workspace.creator && (
            <span className="text-border">|</span>
          )}

          {/* Creator */}
          {workspace.creator && (
            <span className="text-xs text-muted-foreground">
              by <span className="font-medium text-foreground">{workspace.creator}</span>
            </span>
          )}
        </div>

        {/* Inline Asks/Gives */}
        {(asks?.length || gives?.length) && (
          <div className="mb-4 flex flex-wrap gap-4 text-xs">
            {asks && asks.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Needs:</span>
                <div className="flex flex-wrap gap-1">
                  {asks.slice(0, 3).map((ask, i) => (
                    <span key={i} className="rounded bg-blue-500/10 px-1.5 py-0.5 text-blue-400">
                      {ask}
                    </span>
                  ))}
                  {asks.length > 3 && (
                    <span className="text-muted-foreground">+{asks.length - 3}</span>
                  )}
                </div>
              </div>
            )}
            {gives && gives.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Offers:</span>
                <div className="flex flex-wrap gap-1">
                  {gives.slice(0, 3).map((give, i) => (
                    <span key={i} className="rounded bg-green-500/10 px-1.5 py-0.5 text-green-400">
                      {give}
                    </span>
                  ))}
                  {gives.length > 3 && (
                    <span className="text-muted-foreground">+{gives.length - 3}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Coming Soon - More features */}
        <p className="text-xs text-muted-foreground">
          Comments, collaboration & matching coming soon
        </p>
      </div>
    </header>
  );
}
