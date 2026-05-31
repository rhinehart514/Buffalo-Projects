/**
 * StatusBadge - status indicators for proof, workflow, and system state.
 */

"use client";

import { m } from "framer-motion";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type StatusVariant =
  | "default"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "accent";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STATUS DOT — simple colored dot indicator
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface StatusDotProps extends ComponentPropsWithoutRef<"span"> {
  status: "online" | "offline" | "away" | "busy";
  size?: "sm" | "md" | "lg";
}

const DOT_COLORS = {
  online: "bg-success",
  offline: "bg-foreground-secondary",
  away: "bg-warning",
  busy: "bg-destructive",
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
// INLINE BADGE — small badge for cards/lists
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface InlineBadgeProps extends Omit<
  ComponentPropsWithoutRef<"span">,
  "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd"
> {
  variant?: StatusVariant;
  animated?: boolean;
}

const INLINE_BADGE_STYLES: Record<StatusVariant, string> = {
  default: `
    bg-muted/45
    border-border
    text-foreground-secondary
  `,
  success: `
    bg-success-muted
    border-success/20
    text-success
  `,
  warning: `
    bg-warning-muted
    border-warning/20
    text-warning
  `,
  danger: `
    bg-destructive-muted
    border-destructive/20
    text-destructive
  `,
  info: `
    bg-muted/45
    border-border
    text-foreground
  `,
  accent: `
    bg-muted
    border-border
    text-foreground
  `,
};

export function InlineBadge({
  variant = "default",
  animated = false,
  className,
  children,
  ...props
}: InlineBadgeProps) {
  const Component = animated ? m.span : "span";

  const animationProps = animated
    ? {
        initial: { opacity: 0, scale: 0.9 },
        animate: { opacity: 1, scale: 1 },
        transition: ANIMATIONS.transition.butter,
      }
    : {};

  return (
    <Component
      className={cn(
        "inline-flex items-center justify-center rounded-badge",
        "h-9 px-3.5 text-xs font-medium border",
        INLINE_BADGE_STYLES[variant],
        className,
      )}
      {...animationProps}
      {...props}
    >
      {children}
    </Component>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STATUS PILL — badge with dot indicator
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface StatusPillProps extends Omit<InlineBadgeProps, "variant"> {
  status: "online" | "offline" | "live" | "building" | "archived";
  label?: string;
}

const STATUS_TO_VARIANT: Record<StatusPillProps["status"], StatusVariant> = {
  online: "success",
  offline: "default",
  live: "success",
  building: "info",
  archived: "default",
};

const STATUS_LABELS: Record<StatusPillProps["status"], string> = {
  online: "Online",
  offline: "Offline",
  live: "Live",
  building: "Building",
  archived: "Archived",
};

export function StatusPill({
  status,
  label,
  className,
  ...props
}: StatusPillProps) {
  const variant = STATUS_TO_VARIANT[status];
  const displayLabel = label || STATUS_LABELS[status];

  return (
    <InlineBadge
      variant={variant}
      className={cn("gap-2", className)}
      {...props}
    >
      <StatusDot
        status={
          status === "live"
            ? "online"
            : status === "building"
              ? "away"
              : status === "archived"
                ? "offline"
                : status
        }
        size="sm"
      />
      {displayLabel}
    </InlineBadge>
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

export type TelemetryTone =
  | "live"
  | "done"
  | "building"
  | "queued"
  | "failed"
  | "idle";

interface StatusTagProps extends ComponentPropsWithoutRef<"span"> {
  tone: TelemetryTone;
  /** Render value in monospace + tabular-nums (status codes, durations, hashes). */
  mono?: boolean;
  /** Show the leading state dot. Defaults to true. */
  dot?: boolean;
}

const TELEMETRY_STYLES: Record<TelemetryTone, { pill: string; dot: string }> = {
  live: {
    pill: "border-success/25 bg-success-muted text-success",
    dot: "bg-success",
  },
  done: {
    pill: "border-success/25 bg-success-muted text-success",
    dot: "bg-success",
  },
  building: {
    pill: "border-warning/25 bg-warning-muted text-warning",
    dot: "bg-warning",
  },
  queued: {
    pill: "border-border bg-muted/40 text-foreground-secondary",
    dot: "bg-foreground/35",
  },
  failed: {
    pill: "border-destructive/25 bg-destructive-muted text-destructive",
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
        "inline-flex h-5 items-center gap-1.5 rounded-badge border px-2 text-[11px] font-medium leading-none",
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
