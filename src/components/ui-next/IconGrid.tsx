"use client";

import { m, useReducedMotion, type Variants } from "framer-motion";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

export type IconGridItem = {
  id: string;
  icon: ReactNode;
  label: string;
  description?: string;
  disabled?: boolean;
};

export interface IconGridProps
  extends Omit<
    ComponentPropsWithoutRef<"div">,
    | "onAnimationEnd"
    | "onAnimationIteration"
    | "onAnimationStart"
    | "onDrag"
    | "onDragEnd"
    | "onDragStart"
    | "onSelect"
  > {
  items: IconGridItem[];
  selectedId?: string;
  onSelect?: (item: IconGridItem) => void;
  columns?: "auto" | "compact" | "wide";
}

const gridColumns: Record<NonNullable<IconGridProps["columns"]>, string> = {
  auto: "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6",
  compact: "grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8",
  wide: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
};

const containerVariants: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.06,
    },
  },
};

const itemVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: ANIMATIONS.transition.card,
  },
};

export const IconGrid = forwardRef<HTMLDivElement, IconGridProps>(
  (
    { items, selectedId, onSelect, columns = "auto", className, ...props },
    ref,
  ) => {
    const reduceMotion = useReducedMotion();
    const isSelectable = Boolean(onSelect);

    return (
      <m.div
        ref={ref}
        className={cn("grid gap-3", gridColumns[columns], className)}
        variants={reduceMotion ? undefined : containerVariants}
        initial={reduceMotion ? false : "initial"}
        animate="animate"
        {...props}
      >
        {items.map((item) => {
          const isSelected = item.id === selectedId;
          const Component = isSelectable ? m.button : m.div;

          return (
            <Component
              key={item.id}
              type={isSelectable ? "button" : undefined}
              disabled={isSelectable ? item.disabled : undefined}
              aria-pressed={isSelectable ? isSelected : undefined}
              aria-label={item.label}
              className={cn(
                "group relative flex min-h-28 flex-col items-center justify-center gap-3 rounded-card bg-glass-fill p-4 text-center",
                "ring-1 ring-glass-border transition-[background-color,box-shadow] duration-200",
                "hover:bg-glass-fill-elevated hover:shadow-[0_14px_42px_rgba(0,0,0,0.08)] hover:ring-glass-border-hover",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                isSelectable && "cursor-pointer",
                isSelected && "bg-primary-subtle ring-primary/25",
                item.disabled && "pointer-events-none opacity-50",
              )}
              variants={reduceMotion ? undefined : itemVariants}
              whileTap={
                reduceMotion || item.disabled ? undefined : { scale: 0.96 }
              }
              transition={ANIMATIONS.transition.micro}
              onClick={() => onSelect?.(item)}
            >
              <span
                className={cn(
                  "inline-flex size-11 items-center justify-center rounded-control bg-glass-fill-elevated text-foreground",
                  "ring-1 ring-glass-border transition-[transform,background-color] duration-200 group-hover:scale-[1.03]",
                  isSelected && "bg-foreground text-background",
                )}
              >
                {item.icon}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-foreground">
                  {item.label}
                </span>
                {item.description && (
                  <span className="mt-1 line-clamp-2 block text-xs leading-5 text-foreground-secondary">
                    {item.description}
                  </span>
                )}
              </span>
            </Component>
          );
        })}
      </m.div>
    );
  },
);

IconGrid.displayName = "IconGrid";
