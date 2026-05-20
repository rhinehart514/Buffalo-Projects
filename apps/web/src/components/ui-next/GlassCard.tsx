/**
 * GlassCard - soft translucent cards for proof and workspace surfaces.
 */

"use client";

import { m } from "framer-motion";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type GlassCardVariant =
  | "default"
  | "elevated"
  | "accent"
  | "stat"
  | "row"
  | "session";

type GlassCardSize = "sm" | "md" | "lg";

interface GlassCardProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  variant?: GlassCardVariant;
  size?: GlassCardSize;
  interactive?: boolean;
  animated?: boolean;
}

const VARIANT_STYLES: Record<GlassCardVariant, string> = {
  default: `
    bg-glass-fill
    border border-glass-border
    shadow-lg
  `,
  elevated: `
    bg-glass-fill-elevated
    border border-glass-border-hover
    shadow-xl
  `,
  accent: `
    bg-glass-fill-elevated
    border border-glass-accent-border
    shadow-[0_8px_40px_hsl(var(--glow-accent)),inset_0_1px_0_hsl(var(--glow-accent))]
  `,
  stat: `
    bg-glass-fill-strong
    border border-glass-border-strong
    shadow-lg
  `,
  row: `
    bg-glass-fill/50
    border border-glass-border/50
  `,
  session: `
    bg-glass-fill-strong
    border border-primary/15
    shadow-[0_8px_40px_hsl(var(--glow-accent)),inset_0_1px_0_hsl(var(--glow-accent))]
  `,
};

const SIZE_STYLES: Record<GlassCardSize, string> = {
  sm: "p-4 rounded-xl",
  md: "p-6 rounded-2xl",
  lg: "p-7 rounded-2xl",
};

const INTERACTIVE_STYLES = `
  cursor-pointer
  transition-[background-color,border-color,box-shadow,opacity,transform] duration-200
  hover:bg-glass-fill-elevated
  hover:border-glass-border-hover
  hover:shadow-xl
`;

export function GlassCard({
  variant = "default",
  size = "md",
  interactive = false,
  animated = false,
  className,
  children,
  ...props
}: GlassCardProps) {
  const { onAnimationStart: _onAnimationStart, ...motionSafeProps } = props;
  const animationProps = animated
    ? {
        transition: ANIMATIONS.transition.butter,
        ...(interactive && {
          whileHover: { y: -2, scale: 1.005 },
          whileTap: { scale: 0.995 },
        }),
      }
    : {};

  if (animated) {
    return (
      <m.div
        className={cn(
          "relative backdrop-blur-surface",
          VARIANT_STYLES[variant],
          SIZE_STYLES[size],
          interactive && INTERACTIVE_STYLES,
          className,
        )}
        {...animationProps}
        {...motionSafeProps}
      >
        {children}
      </m.div>
    );
  }

  return (
    <div
      className={cn(
        "relative backdrop-blur-surface",
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        interactive && INTERACTIVE_STYLES,
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

