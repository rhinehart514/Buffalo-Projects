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
  online: "bg-[#5CB85C]",
  offline: "bg-[#5C6078]",
  away: "bg-[#F59E0B]",
  busy: "bg-[#E85D5D]",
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
    bg-[rgba(255,255,255,0.024)]
    border-[rgba(255,255,255,0.063)]
    text-[#8B8FA5]
  `,
  success: `
    bg-[rgba(92,184,92,0.1)]
    border-[rgba(52,211,153,0.2)]
    text-[#5CB85C]
  `,
  warning: `
    bg-[rgba(245,158,11,0.1)]
    border-[rgba(251,191,36,0.2)]
    text-[#F59E0B]
  `,
  danger: `
    bg-[rgba(232,93,93,0.1)]
    border-[rgba(248,113,113,0.2)]
    text-[#E85D5D]
  `,
  info: `
    bg-[rgba(59,130,246,0.1)]
    border-[rgba(59,130,246,0.2)]
    text-[#3B82F6]
  `,
  accent: `
    bg-[rgba(59,130,246,0.06)]
    border-[rgba(59,130,246,0.125)]
    text-[#3B82F6]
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
        positive ? "text-[#5CB85C]" : "text-[#E85D5D]",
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
