/**
 * Badge - compact metadata and proof/status labels.
 */

"use client";

import { m } from "framer-motion";
import type { ComponentPropsWithoutRef } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type CoreBadgeVariant =
  | "default"
  | "secondary"
  | "blue"
  | "green"
  | "red"
  | "amber"
  | "purple"
  | "pink";
type BadgeVariant = CoreBadgeVariant | "destructive" | "outline";
type BadgeSize = "sm" | "md";

interface BadgeProps
  extends Omit<
    ComponentPropsWithoutRef<"span">,
    | "onDrag"
    | "onDragStart"
    | "onDragEnd"
    | "onAnimationStart"
    | "onAnimationEnd"
    | "onAnimationIteration"
  > {
  variant?: BadgeVariant;
  size?: BadgeSize;
  animated?: boolean;
}

const VARIANT_STYLES: Record<CoreBadgeVariant, string> = {
  default: "bg-glass-fill-elevated text-foreground border-glass-border",
  secondary: "bg-glass-fill text-foreground-secondary border-glass-border",
  blue: "bg-primary/10 text-primary border-primary/20",
  green: "bg-success/10 text-success border-success/20",
  red: "bg-destructive/10 text-destructive border-destructive/20",
  amber: "bg-warning/10 text-warning border-warning/20",
  purple: "bg-primary/10 text-primary border-primary/20",
  pink: "bg-primary/10 text-primary border-primary/20",
};

const resolveVariant = (variant: BadgeVariant): CoreBadgeVariant => {
  if (variant === "destructive") {
    return "red";
  }
  if (variant === "outline") {
    return "secondary";
  }
  return variant;
};

const SIZE_STYLES = {
  sm: "px-1.5 py-0.5 text-[0.6875rem]", // 11px
  md: "px-2 py-0.5 text-xs", // 12px
} as const;

export function Badge({
  variant = "default",
  size = "md",
  animated = true,
  className,
  children,
  ...props
}: BadgeProps) {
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
        "inline-flex items-center",
        "rounded border font-medium",
        "transition-[background-color,border-color,color,opacity,transform] duration-150",
        VARIANT_STYLES[resolveVariant(variant)],
        SIZE_STYLES[size],
        className,
      )}
      {...animationProps}
      {...props}
    >
      {children}
    </Component>
  );
}

// Dot indicator
interface DotProps extends ComponentPropsWithoutRef<"span"> {
  variant?: BadgeVariant;
  animated?: boolean;
}

export function Dot({
  variant = "default",
  animated = true,
  className,
  ...props
}: DotProps) {
  const DOT_COLORS: Record<CoreBadgeVariant, string> = {
    default: "bg-foreground-secondary",
    secondary: "bg-foreground-secondary/60",
    blue: "bg-primary",
    green: "bg-success",
    red: "bg-destructive",
    amber: "bg-warning",
    purple: "bg-primary",
    pink: "bg-primary",
  };

  const resolvedVariant = resolveVariant(variant);
  const Component = animated ? m.span : "span";

  const animationProps = animated
    ? {
        initial: { scale: 0, opacity: 0 },
        animate: { scale: 1, opacity: 1 },
        transition: { ...ANIMATIONS.spring.bouncy, delay: 0.1 },
      }
    : {};

  return (
    // @ts-expect-error - Framer Motion type conflict
    <Component
      className={cn(
        "inline-block h-2 w-2 rounded-full",
        DOT_COLORS[resolvedVariant],
        className,
      )}
      {...animationProps}
      {...props}
    />
  );
}
