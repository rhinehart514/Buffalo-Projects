/**
 * SpotlightCard - Glass card with mouse-tracking radial spotlight
 * Premium interaction pattern from OpenAI/Linear
 */

"use client";

import { m, useMotionTemplate, useMotionValue } from "framer-motion";
import type { HTMLMotionProps } from "framer-motion";
import type { MouseEvent, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

interface SpotlightCardProps extends Omit<
  HTMLMotionProps<"div">,
  "children" | "onMouseMove"
> {
  children: ReactNode;
  /** Spotlight color - defaults to primary blue */
  spotlightColor?: string;
  /** Spotlight size in pixels */
  spotlightSize?: number;
  /** Enable hover lift animation */
  interactive?: boolean;
  /** Card padding size */
  size?: "sm" | "md" | "lg";
}

const SIZE_STYLES = {
  sm: "p-4 rounded-xl",
  md: "p-6 rounded-2xl",
  lg: "p-8 rounded-2xl",
};

export function SpotlightCard({
  children,
  spotlightColor = "hsl(var(--primary) / 0.12)",
  spotlightSize = 250,
  interactive = true,
  size = "md",
  className,
  ...props
}: SpotlightCardProps) {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const spotlight = useMotionTemplate`radial-gradient(${spotlightSize}px circle at ${mouseX}px ${mouseY}px, ${spotlightColor}, transparent 80%)`;

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  }

  return (
    <m.div
      onMouseMove={handleMouseMove}
      className={cn(
        "group relative overflow-hidden backdrop-blur-surface",
        "bg-glass-fill border border-glass-border",
        "transition-[border-color,box-shadow] duration-200",
        "hover:border-glass-border-hover hover:shadow-xl",
        SIZE_STYLES[size],
        className,
      )}
      transition={ANIMATIONS.spring.snappy}
      {...(interactive && {
        whileHover: { y: -2, scale: 1.005 },
        whileTap: { scale: 0.995 },
      })}
      {...props}
    >
      {/* Spotlight overlay */}
      <m.div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: spotlight }}
      />
      {/* Top edge highlight */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.07] to-transparent" />
      {/* Content */}
      <div className="relative z-10">{children}</div>
    </m.div>
  );
}

/**
 * ProofPagePreview - Shows what a proof page looks like
 * Used on landing to show the outcome of creating a project
 */
interface ProofPagePreviewProps {
  title?: string;
  description?: string;
  tags?: string[];
  className?: string;
}

export function ProofPagePreview({
  title = "Habit Tracker CLI",
  description = "A command-line habit tracker with streaks, analytics, and GitHub-style contribution graphs.",
  tags = ["TypeScript", "Node.js", "SQLite"],
  className,
}: ProofPagePreviewProps) {
  return (
    <SpotlightCard
      size="lg"
      interactive
      className={cn("cursor-pointer", className)}
    >
      {/* Mini proof page mockup */}
      <div className="flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              {title}
            </h3>
            <p className="text-sm leading-relaxed text-foreground-secondary tracking-[-0.011em]">
              {description}
            </p>
          </div>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-glass-fill-elevated">
            <span className="text-xs font-medium text-primary">92</span>
          </div>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-glass-fill-elevated px-2.5 py-1 text-xs font-medium text-foreground-secondary"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Evidence preview */}
        <div className="flex gap-2">
          <div className="h-16 w-24 rounded-lg bg-glass-fill-elevated" />
          <div className="h-16 w-24 rounded-lg bg-glass-fill-elevated" />
          <div className="h-16 flex-1 rounded-lg bg-glass-fill-elevated" />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-glass-border pt-4">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-full bg-glass-fill-elevated" />
            <span className="text-sm text-foreground-secondary">@builder</span>
          </div>
          <span className="text-xs text-foreground-tertiary">
            View proof page →
          </span>
        </div>
      </div>
    </SpotlightCard>
  );
}
