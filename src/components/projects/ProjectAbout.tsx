"use client";

import { cn } from "@/lib/utils";
import { PROJECT_PAGE } from "@/tokens/semantic/project-page";
import type { Workspace } from "@/types";

export interface ProjectAboutProps {
  workspace: Workspace;
  className?: string;
}

export function ProjectAbout({ workspace, className }: ProjectAboutProps) {
  const description = workspace.description || workspace.projectDescription;
  if (!description) {return null;}

  return (
    <section
      className={cn(
        PROJECT_PAGE.section.maxWidth,
        "mx-auto",
        PROJECT_PAGE.section.padding.desktop,
        `${PROJECT_PAGE.breakpoints.md}${PROJECT_PAGE.section.padding.mobile}`,
        className,
      )}
    >
      <h2
        className={cn(
          PROJECT_PAGE.section.header.size,
          PROJECT_PAGE.section.header.tracking,
          PROJECT_PAGE.section.header.transform,
          PROJECT_PAGE.section.header.weight,
          PROJECT_PAGE.section.header.color,
          "mb-4",
        )}
      >
        About
      </h2>
      <div
        className={cn(
          "prose prose-lg dark:prose-invert max-w-4xl",
          "whitespace-pre-wrap leading-relaxed text-foreground/90",
        )}
      >
        {description}
      </div>
      {workspace.oneLiner && workspace.oneLiner !== description && (
        <p className="mt-4 text-lg font-light italic text-muted-foreground">
          "{workspace.oneLiner}"
        </p>
      )}
    </section>
  );
}
