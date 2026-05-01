/**
 * StatusBadge - Buffalo Design System
 * Status indicators from .pen design kit
 * Online/Offline dots, inline badges, status pills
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
  pulse?: boolean;
  size?: "sm" | "md" | "lg";
}

const DOT_COLORS = {
  online: "bg-success", // #5CB85C from .pen
  offline: "bg-foreground-secondary", // text-tertiary from .pen
  away: "bg-warning", // #F59E0B from .pen
  busy: "bg-destructive", // #E85D5D from .pen
};

const DOT_SIZES = {
  sm: "h-2 w-2",
  md: "h-2.5 w-2.5",
  lg: "h-3 w-3",
};

export function StatusDot({
  status,
  pulse = false,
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
    >
      {pulse && status === "online" && (
        <span
          className={cn(
            "absolute inset-0 rounded-full animate-ping",
            DOT_COLORS[status],
            "opacity-75",
          )}
        />
      )}
    </span>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INLINE BADGE — small badge for cards/lists
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface InlineBadgeProps
  extends Omit<
    ComponentPropsWithoutRef<"span">,
    | "onDrag"
    | "onDragStart"
    | "onDragEnd"
    | "onAnimationStart"
    | "onAnimationEnd"
  > {
  variant?: StatusVariant;
  animated?: boolean;
}

const INLINE_BADGE_STYLES: Record<StatusVariant, string> = {
  default: `
    bg-glass-fill
    border-glass-border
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
    bg-info-muted
    border-info/20
    text-info
  `,
  accent: `
    bg-primary-subtle
    border-primary/20
    text-primary
  `,
};

export function InlineBadge({
  variant = "default",
  animated = true,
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
        "inline-flex items-center justify-center rounded-full",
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
// STAT BADGE — for stat cards with change indicator
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface StatBadgeProps
  extends Omit<
    ComponentPropsWithoutRef<"span">,
    | "onDrag"
    | "onDragStart"
    | "onDragEnd"
    | "onAnimationStart"
    | "onAnimationEnd"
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
