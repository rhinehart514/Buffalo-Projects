"use client";

import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";

export interface ProjectAboutProps {
  workspace: Workspace;
  className?: string;
}

/**
 * ProjectAbout - Minimal description
 * Just the text, no chrome
 */
export function ProjectAbout({ workspace, className }: ProjectAboutProps) {
  const description = workspace.description || workspace.projectDescription;

  if (!description) {
    return null;
  }

  return (
    <section
      className={cn(
        "border-t border-border py-6 md:py-8",
        className,
      )}
    >
      <div className="mx-auto max-w-5xl px-6">
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">
          About
        </h2>
        <p className="whitespace-pre-wrap text-sm text-foreground leading-relaxed">
          {description}
        </p>
      </div>
    </section>
  );
}
