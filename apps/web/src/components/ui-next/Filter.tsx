/**
 * Filter - active and inactive filter pills for dense workspace views.
 */

"use client";

import { m } from "framer-motion";
import type { ComponentPropsWithoutRef } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

interface FilterProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  active?: boolean;
  animated?: boolean;
}

export function Filter({
  active = false,
  animated = true,
  className,
  children,
  ...props
}: FilterProps) {
  const { onAnimationStart: _onAnimationStart, ...motionSafeProps } = props;
  const animationProps = animated
    ? {
        whileHover: { scale: 1.02 },
        whileTap: { scale: 0.98 },
        transition: ANIMATIONS.transition.micro,
      }
    : {};

  if (animated) {
    return (
      <m.button
        className={cn(
          "inline-flex h-9 items-center justify-center rounded-full px-4",
          "text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-150",
          active
            ? "bg-primary text-foreground-primary shadow-[0_0_8px_hsl(var(--glow-accent))]"
            : "bg-glass-fill text-foreground border border-glass-border hover:bg-glass-fill-elevated hover:border-glass-border-hover",
          className,
        )}
        {...animationProps}
        {...motionSafeProps}
      >
        {children}
      </m.button>
    );
  }

  return (
    <button
      className={cn(
        "inline-flex h-9 items-center justify-center rounded-full px-4",
        "text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-150",
        active
          ? "bg-primary text-foreground-primary shadow-[0_0_8px_hsl(var(--glow-accent))]"
          : "bg-glass-fill text-foreground border border-glass-border hover:bg-glass-fill-elevated hover:border-glass-border-hover",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FILTER GROUP — horizontal list of filters
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface FilterOption {
  value: string;
  label: string;
}

interface FilterGroupProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  options: FilterOption[];
  value: string;
  onValueChange: (value: string) => void;
}

export function FilterGroup({
  options,
  value,
  onValueChange,
  className,
  ...props
}: FilterGroupProps) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)} {...props}>
      {options.map((option) => (
        <Filter
          key={option.value}
          active={value === option.value}
          onClick={() => onValueChange(option.value)}
        >
          {option.label}
        </Filter>
      ))}
    </div>
  );
}
