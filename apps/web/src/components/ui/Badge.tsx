// Badge carries semantic tones and optional source artwork; Tag uses the separate compact label treatment.
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithRef } from "react";

import { SourceMark, type SourceMarkName } from "@/icons/SourceMark";
import { cn } from "@/lib/utils";

export const badgeVariants = cva("ui-badge", {
  variants: {
    variant: {
      primary: "ui-badge-primary",
      // The base `ui-badge` is already the quiet, muted label.
      secondary: "",
      success: "ui-tone-success",
      warning: "ui-tone-warning",
      destructive: "ui-tone-danger",
      outline: "ui-badge-outline",
    },
    appearance: {
      default: "",
      outline: "ui-badge-outline",
      ghost: "ui-badge-ghost",
    },
    size: {
      lg: "ui-size-md",
      md: "ui-size-sm",
      sm: "ui-size-sm",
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
    Omit<ComponentPropsWithRef<"span">, "color">,
    VariantProps<typeof badgeVariants> {
  logo?: SourceMarkName;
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
