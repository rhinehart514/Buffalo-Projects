"use client";

import { m } from "framer-motion";
import { MapPin, Calendar, Users, Target, Code } from "@/icons";
import { Badge } from "@/components/unified";
import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";

export interface ProjectQuickInfoProps {
  workspace: Workspace;
  className?: string;
}

/**
 * ProjectQuickInfo - LinkedIn-style summary card
 *
 * Design: At-a-glance project information
 * Content: Creator, problem statement, looking for, quick stats, tech stack
 * Placement: Immediately after header, above fold
 */
export function ProjectQuickInfo({
  workspace,
  className,
}: ProjectQuickInfoProps) {
  const createdDate = workspace.createdAt
    ? new Date(workspace.createdAt).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      })
    : null;

  // Calculate meaningful stats only
  const hasStats =
    (workspace.views && workspace.views > 50) ||
    (workspace.pivots && workspace.pivots.length > 0) ||
    (workspace.githubStats?.stars && workspace.githubStats.stars > 10);

  return (
    <m.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className={cn(
        "border-b border-border/40 bg-card",
        "py-8 md:py-12",
        className,
      )}
    >
      <div className="mx-auto max-w-4xl px-6">
        {/* Creator & Basic Info */}
        <div className="mb-6 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          {workspace.creator && (
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="font-medium text-foreground">
                {workspace.creator}
              </span>
            </div>
          )}
          {workspace.location && (
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              <span className="capitalize">{workspace.location}</span>
            </div>
          )}
          {createdDate && (
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              <span>Since {createdDate}</span>
            </div>
          )}
        </div>

        {/* Problem Statement (if exists) */}
        {workspace.problemStatement && (
          <div className="mb-6 rounded-lg border border-border/50 bg-muted/20 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
              <Target className="h-4 w-4" />
              Problem We're Solving
            </div>
            <p className="text-base leading-relaxed text-foreground/90">
              {workspace.problemStatement}
            </p>
          </div>
        )}

        {/* Looking For (if exists) */}
        {workspace.lookingFor && workspace.lookingFor.length > 0 && (
          <div className="mb-6">
            <div className="mb-3 text-sm font-medium text-foreground">
              Looking For
            </div>
            <div className="flex flex-wrap gap-2">
              {workspace.lookingFor.map((item) => (
                <Badge key={item} variant="secondary" className="capitalize">
                  {item.replace("-", " ")}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Tech Stack (if exists) */}
        {workspace.techStack && workspace.techStack.length > 0 && (
          <div className="mb-6">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
              <Code className="h-4 w-4" />
              Tech Stack
            </div>
            <div className="flex flex-wrap gap-2">
              {workspace.techStack.map((tech) => (
                <Badge key={tech} variant="outline">
                  {tech}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Quick Stats (filtered to meaningful only) */}
        {hasStats && (
          <div className="grid grid-cols-2 gap-4 border-t border-border/40 pt-6 md:grid-cols-4">
            {workspace.views && workspace.views > 50 && (
              <div>
                <div className="text-2xl font-bold text-foreground">
                  {workspace.views.toLocaleString()}
                </div>
                <div className="text-sm text-muted-foreground">Views</div>
              </div>
            )}
            {workspace.pivots && workspace.pivots.length > 0 && (
              <div>
                <div className="text-2xl font-bold text-foreground">
                  {workspace.pivots.length}
                </div>
                <div className="text-sm text-muted-foreground">
                  {workspace.pivots.length === 1 ? "Pivot" : "Pivots"}
                </div>
              </div>
            )}
            {workspace.githubStats?.stars &&
              workspace.githubStats.stars > 10 && (
                <div>
                  <div className="text-2xl font-bold text-foreground">
                    {workspace.githubStats.stars}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    GitHub Stars
                  </div>
                </div>
              )}
            {workspace.documents && workspace.documents.length > 0 && (
              <div>
                <div className="text-2xl font-bold text-foreground">
                  {workspace.documents.length}
                </div>
                <div className="text-sm text-muted-foreground">
                  Evidence Docs
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </m.section>
  );
}
