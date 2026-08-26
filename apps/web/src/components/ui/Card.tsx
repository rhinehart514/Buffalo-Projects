/**
 * Card - bounded content objects for proof, coaching, and workspace lists.
 *
 * Use Card when the boundary itself carries meaning: one project, one evidence
 * object, one coach note, one warning, one repeated row group. Prefer Surface
 * for app shells and broad layout panels.
 */

"use client";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { m, useReducedMotion } from "framer-motion";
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
          "bp-hover-surface cursor-pointer hover:border-border-hover hover:bg-muted/20",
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
        true: "border-border-hover ring-1 ring-ring/40",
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

export interface CardLinkProps
  extends
    Omit<ComponentPropsWithoutRef<"a">, "onDrag" | "onDragStart" | "onDragEnd">,
    VariantProps<typeof cardVariants> {
  selected?: boolean;
  disabled?: boolean;
  asChild?: boolean;
}

export function CardLink({
  variant = "interactive",
  padding = "sm",
  radius = "lg",
  selected,
  disabled,
  asChild = false,
  className,
  children,
  ...props
}: CardLinkProps) {
  const Comp = asChild ? Slot : "a";

  return (
    <Comp
      data-slot="card-link"
      aria-disabled={disabled || undefined}
      className={cn(
        cardVariants({ variant, padding, radius, selected, disabled }),
        "block no-underline focus-blue",
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}

export interface CardButtonProps
  extends
    Omit<
      ComponentPropsWithoutRef<"button">,
      "onDrag" | "onDragStart" | "onDragEnd"
    >,
    VariantProps<typeof cardVariants> {
  selected?: boolean;
  disabled?: boolean;
}

export function CardButton({
  variant = "interactive",
  padding = "sm",
  radius = "lg",
  selected,
  disabled,
  type = "button",
  className,
  children,
  ...props
}: CardButtonProps) {
  return (
    <button
      data-slot="card-button"
      type={type}
      disabled={disabled}
      className={cn(
        cardVariants({ variant, padding, radius, selected, disabled }),
        "block w-full text-left focus-blue",
        className,
      )}
      {...props}
    >
      {children}
    </button>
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
