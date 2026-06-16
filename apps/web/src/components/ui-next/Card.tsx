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
    // Flat inspectable object — a Surface preset. Depth is a hairline border
    // on a content fill, never a shadow and never glass (glass lives only on
    // Material chrome). Calm motion: color/border/opacity only, no transform.
    "group/card relative overflow-hidden border bg-card text-card-foreground",
    "transition-[background-color,border-color,opacity] duration-150",
    // The one focus-ring law: container focus routes through `--ring`.
    "focus-ring-within",
  ],
  {
    variants: {
      variant: {
        default: "border-border",
        panel: "border-border bg-card",
        // Elevation steps come from a stronger hairline, not a shadow.
        raised: "border-border-hover/60 bg-card",
        // Evidence/proof objects: weight comes from a stronger hairline,
        // not a gray fill or shadow.
        evidence: "border-border-hover/60 bg-card",
        note: "border-border bg-transparent text-muted-foreground",
        warning: "border-warning/30 bg-transparent",
        success: "border-success/30 bg-transparent",
        interactive:
          "cursor-pointer border-border hover:border-border-hover hover:bg-muted/30",

        // Proof object: the inspectable, vouched-for record. The strongest
        // hairline so a verified proof card reads as the most authoritative
        // object in a list — by border weight, not by shadow.
        proof: "border-border-hover/60 bg-card",

        // Compatibility aliases from the previous Card API.
        elevated: "border-border-hover/60 bg-card",
        minimal: "border-border bg-transparent",
        ghost: "border-transparent bg-transparent",
        outline: "border-border bg-transparent",
        feature: "border-border-hover/60 bg-card",
        light: "border-border bg-card text-card-foreground",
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
        // Selection shares the one rationed-blue token (`--ring`).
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
  // Calm entrance only. No hover lift / press scale — per §1 a Card changes
  // background/border/opacity, never transform. Interactive press feedback is
  // the background-darken on the `interactive` variant, not a motion bounce.
  // The `enter` token carries its own transition; `.resolve` picks the
  // opacity-only path under prefers-reduced-motion (blur is neither transform
  // nor layout, so the global MotionConfig can't strip it — the token must).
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
        "block no-underline",
        "focus-blue",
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

interface ChoiceCardProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "title"
> {
  selected?: boolean;
  title: ReactNode;
  description?: ReactNode;
  indicatorPosition?: "start" | "end";
  indicatorVariant?: "radio" | "checkbox";
}

export function ChoiceCard({
  selected = false,
  title,
  description,
  indicatorPosition = "start",
  indicatorVariant = "radio",
  type = "button",
  className,
  children,
  ...props
}: ChoiceCardProps) {
  const indicator = (
    <span
      aria-hidden
      className={cn(
        "mt-1 flex shrink-0 items-center justify-center border transition-colors",
        indicatorVariant === "checkbox"
          ? "size-4 rounded"
          : "size-3 rounded-full",
        selected
          ? "border-foreground bg-foreground"
          : "border-foreground-secondary",
        indicatorPosition === "end" && "mt-0",
      )}
    >
      {selected && indicatorVariant === "checkbox" && (
        <span className="size-1.5 rounded-sm bg-background" />
      )}
    </span>
  );

  return (
    <button
      data-slot="choice-card"
      data-selected={selected || undefined}
      type={type}
      className={cn(
        "flex w-full rounded-panel border px-4 py-3 text-left transition-[background-color,border-color,color,box-shadow,opacity] duration-150",
        "focus-blue",
        indicatorPosition === "end"
          ? "items-center justify-between gap-3"
          : "items-start gap-3",
        selected
          ? "border-success/45 bg-transparent text-foreground"
          : "border-border bg-transparent text-foreground-secondary hover:border-border-hover hover:text-foreground",
        className,
      )}
      {...props}
    >
      {indicatorPosition === "start" && indicator}
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold text-foreground">
          {title}
        </span>
        {description && (
          <span className="mt-0.5 block text-[13px] leading-5 text-foreground-secondary">
            {description}
          </span>
        )}
        {children}
      </span>
      {indicatorPosition === "end" && indicator}
    </button>
  );
}

export { cardVariants };
