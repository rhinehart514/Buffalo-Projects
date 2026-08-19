/**
 * Filter — a selection chip over a list (active / inactive filter pill).
 *
 * Per PRIMITIVES, filter selection state routes through the interactive-chip
 * shape: a real <button> with `aria-pressed`, calm color-only motion (no scale
 * on hover/press — §1), and tokens not hex. Selected = neutral-ink fill (the
 * one-state-darken), unselected = hairline + secondary ink.
 */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

const filterVariants = cva(
  [
    "focus-blue inline-flex items-center justify-center rounded-button",
    "font-medium transition-[background-color,border-color,color,box-shadow,opacity] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
    "disabled:pointer-events-none disabled:opacity-50",
    // Touch ergonomics: the compact pill height holds on a fine
    // pointer, but coarse (touch) pointers get a ≥44px tap target.
    "pointer-coarse:min-h-11",
  ],
  {
    variants: {
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-4 text-sm",
      },
      tone: {
        default: "",
        quiet: "",
      },
      active: {
        true: "shadow-sm",
        false:
          "border border-border bg-transparent text-foreground-secondary hover:border-border-hover hover:text-foreground",
      },
    },
    compoundVariants: [
      {
        active: true,
        tone: "default",
        className: "bg-foreground text-background",
      },
      {
        active: true,
        tone: "quiet",
        className: "border border-border bg-background text-foreground",
      },
    ],
    defaultVariants: {
      size: "md",
      tone: "default",
      active: false,
    },
  },
);

interface FilterProps
  extends
    Omit<
      ComponentPropsWithoutRef<"button">,
      "onDrag" | "onDragStart" | "onDragEnd"
    >,
    VariantProps<typeof filterVariants> {
  active?: boolean;
  /** Retained for back-compat; motion is calm-by-default, no scale. */
  animated?: boolean;
}

export function Filter({
  active = false,
  animated: _animated,
  size = "md",
  tone = "default",
  type = "button",
  className,
  children,
  ...props
}: FilterProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cn(filterVariants({ size, tone, active }), className)}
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
    <div
      role="group"
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    >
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

export { filterVariants };
