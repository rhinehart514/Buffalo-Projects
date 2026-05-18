/**
 * Badge - compact metadata, proof, status, and filter labels.
 */

"use client";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  [
    "inline-flex items-center justify-center border font-medium",
    "whitespace-nowrap leading-none transition-[background-color,border-color,color,opacity,box-shadow] duration-150",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "border-transparent bg-foreground text-background",
        secondary:
          "border-glass-border bg-glass-fill text-foreground-secondary",
        blue: "border-primary/20 bg-primary text-primary-foreground",
        success: "border-success/20 bg-success text-success-foreground",
        warning: "border-warning/20 bg-warning text-warning-foreground",
        info: "border-primary/20 bg-primary text-primary-foreground",
        destructive:
          "border-destructive/20 bg-destructive text-destructive-foreground",
        outline: "border-glass-border bg-transparent text-foreground",
      },
      appearance: {
        default: "",
        light: "",
        outline: "",
        ghost: "border-transparent bg-transparent shadow-none",
      },
      size: {
        lg: "h-7 min-w-7 gap-1.5 rounded-md px-2 text-xs [&_svg]:size-3.5",
        md: "h-6 min-w-6 gap-1.5 rounded-md px-[0.45rem] text-xs [&_svg]:size-3.5",
        default:
          "h-6 min-w-6 gap-1.5 rounded-md px-[0.45rem] text-xs [&_svg]:size-3.5",
        sm: "h-5 min-w-5 gap-1 rounded-sm px-[0.325rem] text-[0.6875rem] leading-3 [&_svg]:size-3",
        xs: "h-4 min-w-4 gap-1 rounded-sm px-1 text-[0.625rem] leading-2 [&_svg]:size-3",
      },
      shape: {
        default: "",
        circle: "rounded-full",
      },
      disabled: {
        true: "pointer-events-none opacity-50",
      },
    },
    compoundVariants: [
      {
        variant: "primary",
        appearance: "light",
        className: "border-primary/10 bg-primary/10 text-primary",
      },
      {
        variant: "secondary",
        appearance: "light",
        className: "border-glass-border bg-glass-fill-elevated text-foreground",
      },
      {
        variant: "blue",
        appearance: "light",
        className: "border-primary/15 bg-primary/10 text-primary",
      },
      {
        variant: "success",
        appearance: "light",
        className: "border-success/15 bg-success/10 text-success",
      },
      {
        variant: "warning",
        appearance: "light",
        className: "border-warning/15 bg-warning/10 text-warning",
      },
      {
        variant: "info",
        appearance: "light",
        className: "border-primary/15 bg-primary/10 text-primary",
      },
      {
        variant: "destructive",
        appearance: "light",
        className: "border-destructive/15 bg-destructive/10 text-destructive",
      },
      {
        variant: "primary",
        appearance: "outline",
        className: "border-primary/20 bg-primary/10 text-primary",
      },
      {
        variant: "blue",
        appearance: "outline",
        className: "border-primary/20 bg-primary/10 text-primary",
      },
      {
        variant: "success",
        appearance: "outline",
        className: "border-success/20 bg-success/10 text-success",
      },
      {
        variant: "warning",
        appearance: "outline",
        className: "border-warning/20 bg-warning/10 text-warning",
      },
      {
        variant: "info",
        appearance: "outline",
        className: "border-primary/20 bg-primary/10 text-primary",
      },
      {
        variant: "destructive",
        appearance: "outline",
        className: "border-destructive/20 bg-destructive/10 text-destructive",
      },
      {
        variant: "primary",
        appearance: "ghost",
        className: "text-primary",
      },
      {
        variant: "secondary",
        appearance: "ghost",
        className: "text-foreground-secondary",
      },
      {
        variant: "blue",
        appearance: "ghost",
        className: "text-primary",
      },
      {
        variant: "success",
        appearance: "ghost",
        className: "text-success",
      },
      {
        variant: "warning",
        appearance: "ghost",
        className: "text-warning",
      },
      {
        variant: "info",
        appearance: "ghost",
        className: "text-primary",
      },
      {
        variant: "destructive",
        appearance: "ghost",
        className: "text-destructive",
      },
      { appearance: "ghost", size: "lg", className: "px-0" },
      { appearance: "ghost", size: "md", className: "px-0" },
      { appearance: "ghost", size: "sm", className: "px-0" },
      { appearance: "ghost", size: "xs", className: "px-0" },
    ],
    defaultVariants: {
      variant: "primary",
      appearance: "default",
      size: "md",
      shape: "default",
    },
  },
);

const badgeButtonVariants = cva(
  [
    "-me-0.5 inline-flex size-3.5 items-center justify-center rounded-sm p-0",
    "cursor-pointer opacity-60 transition-opacity hover:opacity-100",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40",
    "[&>svg]:size-3.5",
  ],
  {
    variants: {
      variant: {
        default: "",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends
    Omit<ComponentPropsWithoutRef<"span">, "color">,
    VariantProps<typeof badgeVariants> {
  asChild?: boolean;
  dotClassName?: string;
  animated?: boolean;
}

export interface BadgeButtonProps
  extends
    ComponentPropsWithoutRef<"button">,
    VariantProps<typeof badgeButtonVariants> {
  asChild?: boolean;
}

export type BadgeDotProps = ComponentPropsWithoutRef<"span">;

export function Badge({
  className,
  variant,
  size,
  appearance,
  shape,
  asChild = false,
  disabled,
  animated: _animated,
  ...props
}: BadgeProps) {
  const Comp = asChild ? Slot : "span";

  return (
    <Comp
      data-slot="badge"
      aria-disabled={disabled || undefined}
      className={cn(
        badgeVariants({ variant, size, appearance, shape, disabled }),
        className,
      )}
      {...props}
    />
  );
}

export function BadgeButton({
  className,
  variant,
  asChild = false,
  type = "button",
  ...props
}: BadgeButtonProps) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="badge-button"
      className={cn(badgeButtonVariants({ variant }), className)}
      type={asChild ? undefined : type}
      {...props}
    />
  );
}

export function BadgeDot({ className, ...props }: BadgeDotProps) {
  return (
    <span
      data-slot="badge-dot"
      className={cn("size-1.5 rounded-full bg-current opacity-75", className)}
      {...props}
    />
  );
}

type DotVariant = BadgeProps["variant"];

const dotVariantStyles: Record<NonNullable<DotVariant>, string> = {
  primary: "bg-foreground",
  secondary: "bg-foreground-secondary",
  blue: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  info: "bg-primary",
  destructive: "bg-destructive",
  outline: "bg-foreground-secondary",
};

export interface DotProps extends ComponentPropsWithoutRef<"span"> {
  variant?: DotVariant;
}

export function Dot({ variant, className, ...props }: DotProps) {
  const resolvedVariant: NonNullable<DotVariant> = variant ?? "secondary";

  return (
    <span
      className={cn(
        "inline-block size-2 rounded-full",
        dotVariantStyles[resolvedVariant],
        className,
      )}
      {...props}
    />
  );
}
