/**
 * Card - bounded content objects for proof, coaching, and workspace lists.
 *
 * Use Card when the boundary itself carries meaning: one project, one evidence
 * object, one coach note, one warning, one repeated row group. Prefer Surface
 * for app shells and broad layout panels.
 */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { m, useReducedMotion } from "motion/react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

const cardVariants = cva(
  [
    "group/card relative overflow-hidden border border-border bg-card text-card-foreground",
    "transition-[background-color,border-color,box-shadow,opacity,transform] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transform-none motion-reduce:transition-none",
    "focus-ring-within",
  ],
  {
    variants: {
      variant: {
        default: "",
        panel: "",
        raised: "border-border-hover bg-surface-elevated",
        evidence: "border-border-hover",
        note: "bg-transparent text-muted-foreground",
        warning: "border-warning/30 bg-transparent",
        success: "border-success/30 bg-transparent",
        interactive:
          "cursor-pointer hover:-translate-y-px hover:border-border-hover hover:bg-muted/20 hover:shadow-[0_2px_5px_-2px_rgba(16,42,54,0.16)] active:translate-y-0 active:transition-none motion-reduce:hover:translate-y-0",
        proof: "border-border-hover",

        // Compatibility aliases from the previous Card API.
        elevated: "border-border-hover bg-surface-elevated",
        minimal: "bg-transparent",
        ghost: "border-transparent bg-transparent",
        outline: "bg-transparent",
        feature: "border-border-hover",
        light: "text-card-foreground",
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
        true: "border-[var(--bp-border-signal)] bg-[var(--bp-signal-surface)] shadow-[inset_3px_0_0_var(--bp-signal-active),inset_0_1px_0_var(--bp-surface-highlight)] ring-1 ring-[var(--bp-border-signal)]",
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
  const reduce = useReducedMotion() ?? false;
  const animationProps = animated
    ? {
        variants: ANIMATIONS.enter.resolve(reduce),
        initial: "initial" as const,
        animate: "animate" as const,
      }
    : {};

  if (animated) {
    return (
      <m.div
        data-slot="card"
        data-selected={selected || undefined}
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
      data-selected={selected || undefined}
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
      className={cn("mb-4 flex flex-col gap-1.5", className)}
      {...props}
    >
      {children}
    </div>
  );
}

interface CardTitleProps extends ComponentPropsWithoutRef<"h3"> {
  as?: "h1" | "h2" | "h3" | "h4";
}

export function CardTitle({
  as: Component = "h3",
  className,
  children,
  ...props
}: CardTitleProps) {
  return (
    <Component
      data-slot="card-title"
      className={cn(
        "text-base font-semibold leading-snug tracking-normal text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </Component>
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
      className={cn("flex flex-col gap-4", className)}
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
      className={cn("eyebrow-strong", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export { cardVariants };
