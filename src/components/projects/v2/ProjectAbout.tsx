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
      transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
      className={cn(
        "border-b border-white/[0.06] bg-background py-16 md:py-20",
        className,
      )}
    >
      <div className="mx-auto max-w-4xl px-6">
        {/* Section Header */}
        <div className="mb-12 flex items-center gap-4">
          <FileText className="h-7 w-7 text-primary" />
          <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
            About
          </h2>
        </div>

        {/* Description */}
        {description && (
          <div className="prose prose-lg prose-slate dark:prose-invert max-w-none">
            <p className="whitespace-pre-wrap leading-relaxed text-lg md:text-xl text-foreground/90 font-light">
              {description}
            </p>
          </div>
        )}

        {/* One-liner (if different from description and exists) */}
        {workspace.oneLiner &&
          workspace.oneLiner !== description &&
          workspace.oneLiner.length > 20 && (
            <blockquote className="mt-10 border-l-4 border-primary/40 bg-white/[0.02] backdrop-blur-sm rounded-r-xl pl-8 py-6 italic text-xl text-muted-foreground font-light">
              "{workspace.oneLiner}"
            </blockquote>
          )}
      </div>
    </m.section>
  );
}
