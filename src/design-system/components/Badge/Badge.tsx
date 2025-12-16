"use client";

/**
 * Design System v2 - Badge Component
 * "Effortless Premium" - Subtle status indicators that don't scream
 *
 * For tags, status dots, and category labels.
 * Should feel informative, not alarming.
 */

import React from "react";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";

import { durationSeconds } from "../../tokens";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type BadgeVariant =
  | "default"
  | "secondary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "outline";

export type BadgeSize = "sm" | "md" | "lg";

export interface BadgeProps {
  /** Badge content */
  children: React.ReactNode;
  /** Visual variant */
  variant?: BadgeVariant;
  /** Size */
  size?: BadgeSize;
  /** Show a status dot before text */
  dot?: boolean;
  /** Dot color (overrides variant dot color) */
  dotColor?: string;
  /** Make it removable */
  onRemove?: () => void;
  /** Animate on mount */
  animate?: boolean;
  /** Custom className */
  className?: string;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VARIANT STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const variantStyles: Record<BadgeVariant, string> = {
  default: cn(
    "bg-[rgba(255,255,255,0.06)]",
    "text-[#A3A3A3]",
    "border-transparent",
  ),
  secondary: cn(
    "bg-[#0A0A0A]",
    "text-[#A3A3A3]",
    "border-[rgba(255,255,255,0.06)]",
  ),
  success: cn(
    "bg-[rgba(16,185,129,0.1)]",
    "text-[#10B981]",
    "border-[rgba(16,185,129,0.2)]",
  ),
  warning: cn(
    "bg-[rgba(245,158,11,0.1)]",
    "text-[#F59E0B]",
    "border-[rgba(245,158,11,0.2)]",
  ),
  danger: cn(
    "bg-[rgba(239,68,68,0.1)]",
    "text-[#EF4444]",
    "border-[rgba(239,68,68,0.2)]",
  ),
  info: cn(
    "bg-[rgba(0,112,243,0.1)]",
    "text-[#0070F3]",
    "border-[rgba(0,112,243,0.2)]",
  ),
  outline: cn(
    "bg-transparent",
    "text-[#A3A3A3]",
    "border-[rgba(255,255,255,0.1)]",
  ),
};

const dotColors: Record<BadgeVariant, string> = {
  default: "bg-[#525252]",
  secondary: "bg-[#525252]",
  success: "bg-[#10B981]",
  warning: "bg-[#F59E0B]",
  danger: "bg-[#EF4444]",
  info: "bg-[#0070F3]",
  outline: "bg-[#525252]",
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: "h-5 px-1.5 text-xs gap-1",
  md: "h-6 px-2 text-xs gap-1.5",
  lg: "h-7 px-2.5 text-sm gap-1.5",
};

const dotSizes: Record<BadgeSize, string> = {
  sm: "w-1.5 h-1.5",
  md: "w-2 h-2",
  lg: "w-2 h-2",
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BADGE COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function Badge({
  children,
  variant = "default",
  size = "md",
  dot = false,
  dotColor,
  onRemove,
  animate = false,
  className,
}: BadgeProps) {
  const Wrapper = animate ? motion.span : "span";
  const wrapperProps = animate
    ? {
        initial: { opacity: 0, scale: 0.9 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 0.9 },
        transition: { duration: durationSeconds.fast },
      }
    : {};

  return (
    <Wrapper
      {...wrapperProps}
      className={cn(
        // Base
        "inline-flex items-center justify-center",
        "rounded-full",
        "font-medium",
        "border",
        "whitespace-nowrap",
        "select-none",
        // Variant
        variantStyles[variant],
        // Size
        sizeStyles[size],
        className,
      )}
    >
      {/* Status Dot */}
      {dot && (
        <span
          className={cn(
            "rounded-full flex-shrink-0",
            dotSizes[size],
            dotColor || dotColors[variant],
          )}
          style={dotColor ? { backgroundColor: dotColor } : undefined}
        />
      )}

      {/* Content */}
      <span className="truncate">{children}</span>

      {/* Remove Button */}
      {onRemove && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className={cn(
            "flex-shrink-0",
            "rounded-full",
            "hover:bg-[rgba(255,255,255,0.1)]",
            "transition-colors duration-150",
            "-mr-0.5 ml-0.5",
            size === "sm" ? "p-0.5" : "p-1",
          )}
        >
          <svg
            className={size === "sm" ? "w-2.5 h-2.5" : "w-3 h-3"}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      )}
    </Wrapper>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BADGE GROUP - For displaying multiple badges
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface BadgeGroupProps {
  children: React.ReactNode;
  /** Max badges to show before "+N more" */
  max?: number;
  /** Gap between badges */
  gap?: "sm" | "md" | "lg";
  /** Custom className */
  className?: string;
}

const gapStyles = {
  sm: "gap-1",
  md: "gap-1.5",
  lg: "gap-2",
};

export function BadgeGroup({
  children,
  max,
  gap = "md",
  className,
}: BadgeGroupProps) {
  const childArray = React.Children.toArray(children);
  const visibleChildren = max ? childArray.slice(0, max) : childArray;
  const remainingCount = max ? childArray.length - max : 0;

  return (
    <div className={cn("flex flex-wrap items-center", gapStyles[gap], className)}>
      {visibleChildren}
      {remainingCount > 0 && (
        <Badge variant="secondary" size="sm">
          +{remainingCount}
        </Badge>
      )}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STATUS BADGE - Specialized for project status
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type ProjectStatus = "live" | "draft" | "in_progress" | "attention";

const statusConfig: Record<
  ProjectStatus,
  { variant: BadgeVariant; label: string; dotColor: string }
> = {
  live: { variant: "success", label: "Live", dotColor: "#10B981" },
  draft: { variant: "secondary", label: "Draft", dotColor: "#525252" },
  in_progress: { variant: "info", label: "In Progress", dotColor: "#0070F3" },
  attention: { variant: "warning", label: "Needs Attention", dotColor: "#F59E0B" },
};

export interface StatusBadgeProps {
  status: ProjectStatus;
  /** Show text label or just dot */
  showLabel?: boolean;
  size?: BadgeSize;
  className?: string;
}

export function StatusBadge({
  status,
  showLabel = true,
  size = "sm",
  className,
}: StatusBadgeProps) {
  const config = statusConfig[status];

  if (!showLabel) {
    // Just the dot
    return (
      <span
        className={cn("rounded-full", dotSizes[size], className)}
        style={{ backgroundColor: config.dotColor }}
        title={config.label}
      />
    );
  }

  return (
    <Badge
      variant={config.variant}
      size={size}
      dot
      dotColor={config.dotColor}
      className={className}
    >
      {config.label}
    </Badge>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TAG BADGE - For hashtags and categories
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface TagBadgeProps {
  tag: string;
  /** Show # prefix */
  showHash?: boolean;
  /** Make it clickable */
  onClick?: () => void;
  /** Make it removable */
  onRemove?: () => void;
  size?: BadgeSize;
  className?: string;
}

export function TagBadge({
  tag,
  showHash = true,
  onClick,
  onRemove,
  size = "sm",
  className,
}: TagBadgeProps) {
  const isInteractive = onClick || onRemove;

  return (
    <Badge
      variant="outline"
      size={size}
      onRemove={onRemove}
      className={cn(
        isInteractive && "cursor-pointer hover:border-[rgba(255,255,255,0.2)]",
        className,
      )}
    >
      <span onClick={onClick}>
        {showHash ? "#" : ""}
        {tag}
      </span>
    </Badge>
  );
}
