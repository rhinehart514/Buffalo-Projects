/**
 * Filter — a selection chip over a list (active / inactive filter pill).
 *
 * Per PRIMITIVES, filter selection state routes through the interactive-chip
 * shape: a real <button> with `aria-pressed`, calm color-only motion (no scale
 * on hover/press — §1), and tokens not hex. Selected = Lake Ice + signal ink;
 * unselected = hairline + secondary ink.
 */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

const filterVariants = cva(
  [
    "focus-blue inline-flex items-center justify-center rounded-full",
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
        true: "border border-transparent shadow-[inset_0_1px_0_hsl(var(--background)/0.14),0_1px_2px_hsl(var(--foreground)/0.12)]",
        false:
          "border border-border bg-transparent text-foreground-secondary hover:border-border-hover hover:text-foreground",
      },
    },
    compoundVariants: [
      {
        active: true,
        tone: "default",
        className:
          "border-[var(--bp-border-signal)] bg-[var(--bp-signal-surface)] text-[var(--bp-signal-ink)]",
      },
      {
        active: true,
        tone: "quiet",
        className:
          "border-[var(--bp-border-signal)] bg-[var(--bp-signal-surface)] text-[var(--bp-signal-ink)]",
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
      data-slot="filter"
      data-active={active || undefined}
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

export { filterVariants };
