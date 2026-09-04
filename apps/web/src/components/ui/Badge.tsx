/**
 * Badge - compact metadata, proof, status, and filter labels.
 */

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef } from "react";

import { SourceMark, type SourceMarkName } from "@/icons/SourceMark";
import { cn } from "@/lib/utils";

export type BadgeLogo = SourceMarkName;

export const badgeVariants = cva(
  [
    "inline-flex items-center justify-center rounded-badge border border-border/80 font-medium",
    "whitespace-nowrap leading-none transition-[background-color,border-color,color,opacity,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
    "[&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "border-transparent bg-foreground text-background",
        secondary: "border-border bg-transparent text-foreground-secondary",
        success:
          "border-success/25 bg-[var(--bp-success-surface)] text-success",
        warning:
          "border-warning/25 bg-[var(--bp-warning-surface)] text-warning",
        info: "border-border bg-transparent text-foreground",
        destructive:
          "border-destructive/25 bg-[var(--bp-destructive-surface)] text-destructive",
        outline: "border-border bg-transparent text-foreground",
      },
      appearance: {
        default: "",
        light: "border-border bg-card",
        outline: "border-border bg-transparent",
        ghost: "border-transparent bg-transparent shadow-none",
      },
      size: {
        lg: "h-7 min-w-7 gap-1.5 px-2 text-xs [&_svg]:size-3.5",
        md: "h-6 min-w-6 gap-1.5 px-[0.45rem] text-xs [&_svg]:size-3.5",
        default: "h-6 min-w-6 gap-1.5 px-[0.45rem] text-xs [&_svg]:size-3.5",
        sm: "h-5 min-w-5 gap-1 rounded-sm px-[0.325rem] text-[0.6875rem] leading-3 [&_svg]:size-3",
        xs: "h-4 min-w-4 gap-1 rounded-sm px-1 text-[0.625rem] leading-2 [&_svg]:size-3",
      },
      shape: {
        default: "",
        circle: "rounded-full",
      },
    },
    compoundVariants: [
      {
        variant: "primary",
        appearance: "light",
        className: "border-border bg-transparent text-foreground",
      },
      {
        variant: "secondary",
        appearance: "light",
        className: "border-border bg-transparent text-foreground",
      },
      {
        variant: "success",
        appearance: "light",
        className: "border-success/30 bg-transparent text-success",
      },
      {
        variant: "warning",
        appearance: "light",
        className: "border-warning/30 bg-transparent text-warning",
      },
      {
        variant: "info",
        appearance: "light",
        className: "border-border bg-transparent text-foreground",
      },
      {
        variant: "destructive",
        appearance: "light",
        className: "border-destructive/30 bg-transparent text-destructive",
      },
      {
        variant: "primary",
        appearance: "outline",
        className: "border-border bg-transparent text-foreground",
      },
      {
        variant: "success",
        appearance: "outline",
        className: "border-success/30 bg-transparent text-success",
      },
      {
        variant: "warning",
        appearance: "outline",
        className: "border-warning/30 bg-transparent text-warning",
      },
      {
        variant: "info",
        appearance: "outline",
        className: "border-border bg-transparent text-foreground",
      },
      {
        variant: "destructive",
        appearance: "outline",
        className: "border-destructive/30 bg-transparent text-destructive",
      },
      {
        variant: "primary",
        appearance: "ghost",
        className: "text-foreground-secondary",
      },
      {
        variant: "secondary",
        appearance: "ghost",
        className: "text-foreground-secondary",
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
        className: "text-foreground-secondary",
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

export interface BadgeProps
  extends
    Omit<ComponentPropsWithoutRef<"span">, "color">,
    VariantProps<typeof badgeVariants> {
  logo?: BadgeLogo;
}

export function Badge({
  className,
  variant,
  size,
  appearance,
  shape,
  logo,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      data-slot="badge"
      data-variant={variant ?? "primary"}
      data-appearance={appearance ?? "default"}
      data-size={size ?? "md"}
      className={cn(
        badgeVariants({ variant, size, appearance, shape }),
        className,
      )}
      {...props}
    >
      {logo ? <SourceMark source={logo} /> : null}
      {children}
    </span>
  );
}
