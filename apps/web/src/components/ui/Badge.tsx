/**
 * Badge - compact metadata, proof, status, and filter labels.
 */

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef } from "react";

import { SourceMark, type SourceMarkName } from "@/icons/SourceMark";
import { cn } from "@/lib/utils";

export type BadgeLogo = SourceMarkName;

export const badgeVariants = cva("ui-badge", {
  variants: {
    variant: {
      primary: "ui-badge-primary",
      secondary: "ui-badge-secondary",
      success: "ui-tone-success",
      warning: "ui-tone-warning",
      info: "ui-badge-secondary",
      destructive: "ui-tone-danger",
      outline: "ui-badge-outline",
    },
    appearance: {
      default: "",
      light: "ui-badge-light",
      outline: "ui-badge-outline",
      ghost: "ui-badge-ghost",
    },
    size: {
      lg: "ui-size-md",
      md: "ui-size-sm",
      default: "ui-size-sm",
      sm: "ui-size-sm",
      xs: "ui-size-sm",
    },
  },
  defaultVariants: {
    variant: "primary",
    appearance: "default",
    size: "md",
  },
});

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
      className={cn(badgeVariants({ variant, size, appearance }), className)}
      {...props}
    >
      {logo ? <SourceMark source={logo} /> : null}
      {children}
    </span>
  );
}
