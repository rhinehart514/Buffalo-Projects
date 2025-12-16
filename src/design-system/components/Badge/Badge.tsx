"use client";

/**
 * Design System v2 - Badge Component
 * "Effortless Premium" - Subtle status indicators that don't scream
 *
 * For tags, status dots, and category labels.
 * Should feel informative, not alarming.
 */

import { motion } from "framer-motion";
import React from "react";

import { durationSeconds, spring } from "../../tokens";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Core variants
type CoreBadgeVariant =
  | "default"
  | "secondary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "outline";

// Extended variants (aliases for backwards compatibility)
export type BadgeVariant = CoreBadgeVariant | "destructive";

// Map extended variants to core variants
const variantMap: Record<BadgeVariant, CoreBadgeVariant> = {
  default: "default",
  secondary: "secondary",
  success: "success",
  warning: "warning",
  danger: "danger",
  info: "info",
  outline: "outline",
  destructive: "danger", // alias
};

export type BadgeSize = "sm" | "md" | "lg";

// Exclude events that conflict with framer-motion
type SafeSpanProps = Omit<
  React.HTMLAttributes<HTMLSpanElement>,
  | "children"
  | "onDrag"
  | "onDragStart"
  | "onDragEnd"
  | "onAnimationStart"
  | "onAnimationEnd"
>;

export interface BadgeProps extends SafeSpanProps {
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
  /** Inline styles (for custom colors) */
  style?: React.CSSProperties;
  /** Click handler (makes badge interactive) */
  onClick?: (e: React.MouseEvent<HTMLSpanElement>) => void;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VARIANT STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const variantStyles: Record<CoreBadgeVariant, string> = {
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

const dotColors: Record<CoreBadgeVariant, string> = {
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
  style,
  onClick,
  ...rest
}: BadgeProps) {
  // Always use motion.span for interactive badges to enable hover/tap feedback
  const isClickable = !!onClick;
  const useMotion = animate || isClickable;
  const resolvedVariant = variantMap[variant];

  // Non-animated, non-interactive badge
  if (!useMotion) {
    return (
      <span
        {...rest}
        onClick={onClick}
        style={style}
        className={cn(
          // Base
          "inline-flex items-center justify-center",
          "rounded-full",
          "font-medium",
          "border",
          "whitespace-nowrap",
          "select-none",
          // Variant
          variantStyles[resolvedVariant],
          // Size
          sizeStyles[size],
          className,
        )}
      >
        {dot && (
          <span
            className={cn(
              "rounded-full flex-shrink-0",
              dotSizes[size],
              dotColor || dotColors[resolvedVariant],
            )}
            style={dotColor ? { backgroundColor: dotColor } : undefined}
          />
        )}
        <span className="truncate">{children}</span>
        {onRemove && (
          <motion.button
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            transition={spring.snappy}
            className={cn(
              "flex-shrink-0",
              "rounded-full",
              "hover:bg-[rgba(255,255,255,0.1)]",
              "transition-colors duration-150",
              "-mr-0.5 ml-0.5",
              size === "sm" ? "p-0.5" : "p-1",
              "focus-visible:outline-none",
              "focus-visible:ring-1 focus-visible:ring-white/30",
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
          </motion.button>
        )}
      </span>
    );
  }

  // Animated or interactive badge with motion
  return (
    <motion.span
      {...rest}
      onClick={onClick}
      style={style}
      // Entry animation
      initial={animate ? { opacity: 0, scale: 0.9 } : undefined}
      animate={animate ? { opacity: 1, scale: 1 } : undefined}
      exit={animate ? { opacity: 0, scale: 0.9 } : undefined}
      // Interactive feedback - makes users feel IN CONTROL
      whileHover={isClickable ? { scale: 1.02, y: -1 } : undefined}
      whileTap={isClickable ? { scale: 0.97 } : undefined}
      transition={
        isClickable ? spring.snappy : { duration: durationSeconds.fast }
      }
      className={cn(
        // Base
        "inline-flex items-center justify-center",
        "rounded-full",
        "font-medium",
        "border",
        "whitespace-nowrap",
        "select-none",
        // Variant
        variantStyles[resolvedVariant],
        // Size
        sizeStyles[size],
        // Interactive - remove opacity change, motion handles feedback
        isClickable && [
          "cursor-pointer",
          "transition-colors duration-150",
          "hover:border-[rgba(255,255,255,0.15)]",
          // Focus for keyboard users
          "focus-visible:outline-none",
          "focus-visible:ring-2 focus-visible:ring-[#0070F3]/50",
          "focus-visible:ring-offset-1 focus-visible:ring-offset-black",
        ],
        className,
      )}
    >
      {/* Status Dot */}
      {dot && (
        <span
          className={cn(
            "rounded-full flex-shrink-0",
            dotSizes[size],
            dotColor || dotColors[resolvedVariant],
          )}
          style={dotColor ? { backgroundColor: dotColor } : undefined}
        />
      )}

      {/* Content */}
      <span className="truncate">{children}</span>

      {/* Remove Button - with press feedback */}
      {onRemove && (
        <motion.button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          transition={spring.snappy}
          className={cn(
            "flex-shrink-0",
            "rounded-full",
            "hover:bg-[rgba(255,255,255,0.1)]",
            "transition-colors duration-150",
            "-mr-0.5 ml-0.5",
            size === "sm" ? "p-0.5" : "p-1",
            // Focus state
            "focus-visible:outline-none",
            "focus-visible:ring-1 focus-visible:ring-white/30",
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
        </motion.button>
      )}
    </motion.span>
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
    <div
      className={cn("flex flex-wrap items-center", gapStyles[gap], className)}
    >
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
  attention: {
    variant: "warning",
    label: "Needs Attention",
    dotColor: "#F59E0B",
  },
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
