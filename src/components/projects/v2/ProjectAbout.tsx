"use client";

import { m } from "framer-motion";
import { FileText } from "@/icons";
import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";

export interface ProjectAboutProps {
  workspace: Workspace;
  className?: string;
}

/**
 * ProjectAbout v2 - Structured project description
 *
 * Design: Clean prose layout with structured sections
 * Content: Full description, problem statement context
 * Visual: Narrow container for readability
 */
export function ProjectAbout({ workspace, className }: ProjectAboutProps) {
  const description = workspace.description || workspace.projectDescription;

  if (!description && !workspace.problemStatement) {
    return null;
  }

  return (
    <m.section
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.5 }}
      className={cn(
        "border-b border-border/40 bg-background py-12 md:py-16",
        className,
      )}
    >
      <div className="mx-auto max-w-4xl px-6">
        {/* Section Header */}
        <div className="mb-8 flex items-center gap-3">
          <FileText className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            About
          </h2>
        </div>

        {/* Description */}
        {description && (
          <div className="prose prose-lg prose-slate dark:prose-invert max-w-none">
            <p className="whitespace-pre-wrap leading-relaxed text-foreground/90">
              {description}
            </p>
          </div>
        )}

        {/* One-liner (if different from description and exists) */}
        {workspace.oneLiner &&
          workspace.oneLiner !== description &&
          workspace.oneLiner.length > 20 && (
            <blockquote className="mt-8 border-l-4 border-primary/30 bg-muted/30 pl-6 py-4 italic text-lg text-muted-foreground">
              "{workspace.oneLiner}"
            </blockquote>
          )}
      </div>
    </m.section>
  );
}
