/**
 * StatusBadge - status indicators for proof, workflow, and system state.
 */

"use client";

import { m } from "framer-motion";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TELEMETRY TONE — the one status vocabulary (PRIMITIVES.md §2)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//
// live / done = blue · building = amber · failed = red ·
// queued / idle = neutral. Static dot only — no pulse (DESIGN.md bans
// pulsing affordances).

export type TelemetryTone =
  | "live"
  | "done"
  | "building"
  | "queued"
  | "failed"
  | "idle";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STATUS DOT — bare colored dot atom, typed to TelemetryTone
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface StatusDotProps extends ComponentPropsWithoutRef<"span"> {
  status: TelemetryTone;
  size?: "sm" | "md" | "lg";
}

const DOT_COLORS: Record<TelemetryTone, string> = {
  live: "bg-success",
  done: "bg-success",
  building: "bg-warning",
  queued: "bg-foreground/35",
  failed: "bg-destructive",
  idle: "bg-foreground-secondary",
};

const DOT_SIZES = {
  sm: "size-2",
  md: "size-2.5",
  lg: "size-3",
};

export function StatusDot({
  status,
  size = "md",
  className,
  ...props
}: StatusDotProps) {
  return (
    <span
      className={cn(
        "relative inline-block rounded-full",
        DOT_COLORS[status],
        DOT_SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STATUS TAG — compact CI/log-grade telemetry pill
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//
// The open-source-ecosystem register: a dense, ~20px status pill that
// reads like CI/deploy state, not a decorative SaaS chip. One blue
// accent carries live/done; amber=building, red=failed, neutral=idle.
// Static dot only — no pulse (DESIGN.md bans pulsing affordances).

interface StatusTagProps extends ComponentPropsWithoutRef<"span"> {
  tone: TelemetryTone;
  /** Render value in monospace + tabular-nums (status codes, durations, hashes). */
  mono?: boolean;
  /** Show the leading state dot. Defaults to true. */
  dot?: boolean;
}

const TELEMETRY_STYLES: Record<TelemetryTone, { pill: string; dot: string }> = {
  live: {
    pill: "border-success/30 bg-transparent text-success",
    dot: "bg-success",
  },
  done: {
    pill: "border-success/30 bg-transparent text-success",
    dot: "bg-success",
  },
  building: {
    pill: "border-warning/30 bg-transparent text-warning",
    dot: "bg-warning",
  },
  queued: {
    pill: "border-border bg-transparent text-foreground-secondary",
    dot: "bg-foreground/35",
  },
  failed: {
    pill: "border-destructive/30 bg-transparent text-destructive",
    dot: "bg-destructive",
  },
  idle: {
    pill: "border-border bg-transparent text-foreground-tertiary",
    dot: "bg-foreground/25",
  },
};

export function StatusTag({
  tone,
  mono = false,
  dot = true,
  className,
  children,
  ...props
}: StatusTagProps) {
  const styles = TELEMETRY_STYLES[tone];

  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1.5 rounded-badge border px-2 text-[11px] font-semibold leading-none",
        mono && "font-mono tabular-nums tracking-tight",
        styles.pill,
        className,
      )}
      {...props}
    >
      {dot ? (
        <span className={cn("size-1.5 shrink-0 rounded-full", styles.dot)} />
      ) : null}
      {children}
    </span>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STAT BADGE — for stat cards with change indicator
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface StatBadgeProps extends Omit<
  ComponentPropsWithoutRef<"span">,
  "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd"
> {
  value: string | number;
  positive?: boolean;
  icon?: ReactNode;
  animated?: boolean;
}

export function StatBadge({
  value,
  positive = true,
  icon,
  animated = true,
  className,
  ...props
}: StatBadgeProps) {
  const Component = animated ? m.span : "span";

  const animationProps = animated
    ? {
        initial: { opacity: 0, y: -4 },
        animate: { opacity: 1, y: 0 },
        transition: ANIMATIONS.transition.butter,
      }
    : {};

  return (
    <Component
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium",
        positive ? "text-success" : "text-destructive",
        className,
      )}
      {...animationProps}
      {...props}
    >
      {icon}
      {value}
    </Component>
  );
}
