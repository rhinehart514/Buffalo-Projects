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

import { surfaceGeometry } from "./surfaceGeometry";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

const cardVariants = cva("ui-surface", {
  variants: {
    variant: {
      default: "",
      panel: "",
      raised: "ui-surface-raised",
      evidence: "",
      note: "ui-surface-quiet",
      warning: "ui-tone-warning",
      success: "ui-tone-success",
      proof: "",
      minimal: "ui-surface-quiet",
    },
    padding: { ...surfaceGeometry.padding, xs: "" },
    radius: surfaceGeometry.radius,
    selected: { true: "ui-surface-selected" },
    disabled: { true: "ui-disabled" },
  },
  defaultVariants: { variant: "default", padding: "md", radius: "lg" },
});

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
        data-variant={variant}
        data-padding={padding}
        data-radius={radius}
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
      data-variant={variant}
      data-padding={padding}
      data-radius={radius}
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
      className={cn("mb-4 flex flex-col gap-2", className)}
      {...props}
    >
      {children}
    </div>
  );
}

interface CardTitleProps extends ComponentPropsWithoutRef<"h3"> {
  /** "p" keeps the look without adding a heading to the page outline. */
  as?: "h1" | "h2" | "h3" | "h4" | "p";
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
      className={cn("mt-6 flex flex-wrap items-center gap-2", className)}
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
