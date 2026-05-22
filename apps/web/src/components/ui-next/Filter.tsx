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
  size?: "sm" | "md";
  tone?: "default" | "quiet";
}

export function Filter({
  active = false,
  animated = true,
  size = "md",
  tone = "default",
  type = "button",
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
          "inline-flex items-center justify-center rounded-button",
          "text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-150",
          size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-4 text-sm",
          active
            ? tone === "quiet"
              ? "border border-border bg-background text-foreground shadow-sm"
              : "bg-foreground text-background shadow-sm"
            : "border border-border bg-muted/45 text-foreground-secondary hover:border-border-hover hover:bg-muted hover:text-foreground",
          className,
        )}
        type={type}
        {...animationProps}
        {...motionSafeProps}
      >
        {children}
      </m.button>
    );
  }

  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-button",
        "text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-150",
        size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-4 text-sm",
        active
          ? tone === "quiet"
            ? "border border-border bg-background text-foreground shadow-sm"
            : "bg-foreground text-background shadow-sm"
          : "border border-border bg-muted/45 text-foreground-secondary hover:border-border-hover hover:bg-muted hover:text-foreground",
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
