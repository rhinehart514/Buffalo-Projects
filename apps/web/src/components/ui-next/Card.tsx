/**
 * Card - bounded content objects for proof, coaching, and workspace lists.
 *
 * Use Card when the boundary itself carries meaning: one project, one evidence
 * object, one coach note, one warning, one repeated row group. Prefer Surface
 * for app shells and broad layout panels.
 */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { m } from "framer-motion";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

const cardVariants = cva(
  [
    "group/card relative overflow-hidden border text-foreground",
    "transition-[background-color,border-color,box-shadow,opacity,transform] duration-200",
    "focus-within:ring-2 focus-within:ring-primary/25 focus-within:ring-offset-2 focus-within:ring-offset-background",
  ],
  {
    variants: {
      variant: {
        default: "border-glass-border bg-surface-elevated",
        panel: "border-glass-border bg-background shadow-inner",
        raised:
          "border-glass-border-strong bg-surface-elevated shadow-xl shadow-black/10",
        evidence:
          "border-primary/15 bg-primary/5 shadow-[0_18px_60px_hsl(var(--primary)/0.08)]",
        note: "border-glass-border bg-glass-fill text-foreground-secondary",
        warning: "border-warning/20 bg-warning/10",
        success: "border-success/20 bg-success/10",
        interactive:
          "cursor-pointer border-glass-border bg-surface-elevated hover:border-glass-border-hover hover:bg-glass-fill-elevated hover:shadow-xl hover:shadow-black/10",

        // Compatibility aliases from the previous Card API.
        elevated:
          "border-glass-border-strong bg-surface-elevated shadow-xl shadow-black/10",
        minimal: "border-divider bg-transparent",
        ghost: "border-transparent bg-transparent shadow-none",
        outline: "border-glass-border-hover bg-transparent",
        feature:
          "border-primary/15 bg-primary/5 shadow-[0_18px_60px_hsl(var(--primary)/0.08)]",
        light: "border-glass-border bg-glass-fill-elevated text-foreground",
      },
      padding: {
        none: "p-0",
        xs: "p-3",
        sm: "p-4",
        md: "p-5",
        lg: "p-6",
        xl: "p-7",
      },
      radius: {
        sm: "rounded-input",
        md: "rounded-panel",
        lg: "rounded-card",
        xl: "rounded-shell",
      },
      selected: {
        true: "border-primary/35 ring-1 ring-primary/20",
      },
      disabled: {
        true: "pointer-events-none opacity-55",
      },
    },
    defaultVariants: {
      variant: "default",
      padding: "md",
      radius: "lg",
    },
  },
);

export interface CardProps
  extends
    Omit<
      ComponentPropsWithoutRef<"div">,
      "onDrag" | "onDragStart" | "onDragEnd"
    >,
    VariantProps<typeof cardVariants> {
  animated?: boolean;
  asChild?: never;
}

export function Card({
  variant = "default",
  padding = "md",
  radius = "lg",
  selected,
  disabled,
  animated = false,
  className,
  children,
  ...props
}: CardProps) {
  const { onAnimationStart: _onAnimationStart, ...motionSafeProps } = props;
  const animationProps = animated
    ? {
        transition: ANIMATIONS.transition.butter,
        ...(variant === "interactive" && {
          whileHover: { y: -1 },
          whileTap: { scale: 0.995 },
        }),
      }
    : {};

  if (animated) {
    return (
      <m.div
        data-slot="card"
        aria-disabled={disabled || undefined}
        className={cn(
          cardVariants({ variant, padding, radius, selected, disabled }),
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
      data-slot="card"
      aria-disabled={disabled || undefined}
      className={cn(
        cardVariants({ variant, padding, radius, selected, disabled }),
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("mb-4 flex items-start justify-between gap-3", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"h3">) {
  return (
    <h3
      data-slot="card-title"
      className={cn(
        "text-base font-semibold leading-snug tracking-normal text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <p
      data-slot="card-description"
      className={cn("text-sm leading-6 text-foreground-secondary", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardContent({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("space-y-4", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardFooter({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("mt-5 flex flex-wrap items-center gap-2", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardMetaProps extends ComponentPropsWithoutRef<"p"> {
  children: ReactNode;
}

export function CardMeta({ className, children, ...props }: CardMetaProps) {
  return (
    <p
      data-slot="card-meta"
      className={cn(
        "text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary",
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
}

export { cardVariants };
