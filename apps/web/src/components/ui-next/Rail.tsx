/**
 * Rail - persistent side context for readiness, trust, privacy, and next action.
 */

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";

import { cn } from "@/lib/utils";

const railVariants = cva("min-w-0 border text-foreground", {
  variants: {
    variant: {
      default: "border-glass-border bg-surface-elevated",
      solid: "border-glass-border bg-surface-elevated",
      accent: "border-glass-accent-border bg-primary-subtle",
      ghost: "border-transparent bg-transparent",
    },
    radius: {
      md: "rounded-panel",
      lg: "rounded-card",
      xl: "rounded-shell",
    },
    padding: {
      none: "p-0",
      sm: "p-3",
      md: "p-4",
      lg: "p-5",
    },
    sticky: {
      true: "lg:sticky lg:top-5",
    },
  },
  defaultVariants: {
    variant: "default",
    radius: "lg",
    padding: "md",
  },
});

export interface RailProps
  extends ComponentPropsWithoutRef<"aside">, VariantProps<typeof railVariants> {
  title?: string;
  description?: string;
  actions?: ReactNode;
}

export function Rail({
  title,
  description,
  actions,
  variant,
  radius,
  padding,
  sticky,
  className,
  children,
  ...props
}: RailProps) {
  return (
    <aside
      data-slot="rail"
      className={cn(
        railVariants({ variant, radius, padding, sticky }),
        className,
      )}
      {...props}
    >
      {(title || description || actions) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold tracking-normal text-foreground">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-1 text-xs leading-5 text-foreground-secondary">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      )}
      {children}
    </aside>
  );
}

export interface RailSectionProps extends ComponentPropsWithoutRef<"section"> {
  title?: string;
  description?: string;
  actions?: ReactNode;
}

export function RailSection({
  title,
  description,
  actions,
  className,
  children,
  ...props
}: RailSectionProps) {
  return (
    <section
      data-slot="rail-section"
      className={cn(
        "border-t border-glass-border py-4 first:border-t-0 first:pt-0 last:pb-0",
        className,
      )}
      {...props}
    >
      {(title || description || actions) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
                {title}
              </h3>
            )}
            {description && (
              <p className="mt-1 text-xs leading-5 text-foreground-secondary">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      )}
      <div className="space-y-2">{children}</div>
    </section>
  );
}

export interface RailItemProps extends ComponentPropsWithoutRef<"div"> {
  label: string;
  value?: ReactNode;
  description?: string;
  icon?: ReactNode;
  status?: BadgeProps["variant"];
  statusLabel?: string;
  active?: boolean;
}

export function RailItem({
  label,
  value,
  description,
  icon,
  status,
  statusLabel,
  active,
  className,
  ...props
}: RailItemProps) {
  return (
    <div
      data-slot="rail-item"
      className={cn(
        "flex min-w-0 items-start gap-3 rounded-control px-2.5 py-2 text-sm transition-colors",
        active ? "bg-primary-subtle" : "hover:bg-glass-fill",
        className,
      )}
      {...props}
    >
      {icon && (
        <span className="mt-0.5 flex shrink-0 items-center justify-center text-foreground-secondary [&_svg]:size-4">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <p className="truncate font-medium text-foreground">{label}</p>
          {value && (
            <span className="shrink-0 text-xs font-medium tabular-nums text-foreground-secondary">
              {value}
            </span>
          )}
        </div>
        {description && (
          <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-foreground-secondary">
            {description}
          </p>
        )}
        {status && statusLabel && (
          <Badge className="mt-2" variant={status} appearance="light" size="sm">
            {statusLabel}
          </Badge>
        )}
      </div>
    </div>
  );
}

export { railVariants };
