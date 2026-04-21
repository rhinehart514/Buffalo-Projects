/**
 * Filter - Buffalo Design System
 * Active/Inactive filter pills from .pen design kit
 * Used in opportunity listings, project filters, etc.
 */

"use client";

import { m } from "framer-motion";
import type { ComponentPropsWithoutRef } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

interface FilterProps
  extends Omit<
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
  const Component = animated ? m.button : "button";

  const animationProps = animated
    ? {
        whileHover: { scale: 1.02 },
        whileTap: { scale: 0.98 },
        transition: ANIMATIONS.transition.quick,
      }
    : {};

  return (
    // @ts-expect-error - Framer Motion types conflict
    <Component
      className={cn(
        "inline-flex h-9 items-center justify-center rounded-full px-4",
        "text-sm font-medium transition-all duration-150",
        active
          ? "bg-[#3B82F6] text-white shadow-[0_0_8px_rgba(59,130,246,0.3)]"
          : "bg-[rgba(255,255,255,0.024)] text-[#EAEDF3] border border-[rgba(255,255,255,0.063)] hover:bg-[rgba(255,255,255,0.04)] hover:border-[rgba(255,255,255,0.1)]",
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
// FILTER GROUP — horizontal list of filters
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface FilterOption {
  value: string;
  label: string;
}

interface FilterGroupProps
  extends Omit<ComponentPropsWithoutRef<"div">, "onChange"> {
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
