import { cva, type VariantProps } from "class-variance-authority";
import { createElement } from "react";
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

import { cn } from "@/lib/utils";

const surfaceVariants = cva(
  "relative border bg-card text-card-foreground transition-colors duration-150",
  {
    variants: {
      variant: {
        glass: "border-border bg-card/95 shadow-sm",
        panel: "border-border bg-card shadow-none",
        raised: "border-border bg-card shadow-sm",
        solid: "border-border bg-card shadow-none",
        accent: "border-border bg-muted/45 shadow-sm",
        ghost: "border-transparent bg-transparent shadow-none",
      },
      radius: {
        sm: "rounded-input",
        md: "rounded-overlay",
        lg: "rounded-card",
        xl: "rounded-card",
      },
      padding: {
        none: "p-0",
        sm: "p-3",
        md: "p-4",
        lg: "p-5",
        xl: "p-6",
      },
      interactive: {
        true: "hover:border-border-hover hover:bg-muted/45",
      },
    },
    defaultVariants: {
      variant: "panel",
      radius: "lg",
      padding: "lg",
    },
  },
);

type SurfaceOwnProps<T extends ElementType> = VariantProps<
  typeof surfaceVariants
> & {
  as?: T;
  children?: ReactNode;
};

type SurfaceProps<T extends ElementType = "div"> = SurfaceOwnProps<T> &
  Omit<ComponentPropsWithoutRef<T>, keyof SurfaceOwnProps<T>>;

export function Surface<T extends ElementType = "div">({
  as,
  variant,
  radius,
  padding,
  interactive,
  className,
  children,
  ...props
}: SurfaceProps<T>) {
  const Component = as ?? "div";

  return createElement(
    Component,
    {
      className: cn(
        surfaceVariants({ variant, radius, padding, interactive }),
        className,
      ),
      ...props,
    },
    children,
  );
}

interface PageShellProps extends ComponentPropsWithoutRef<"div"> {
  children: ReactNode;
  ambient?: "proof" | "none";
  contentClassName?: string;
}

export function PageShell({
  children,
  ambient = "proof",
  className,
  contentClassName,
  ...props
}: PageShellProps) {
  return (
    <div
      className={cn(
        "relative min-h-screen overflow-hidden bg-background text-foreground",
        className,
      )}
      {...props}
    >
      {ambient === "proof" && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--muted)/0.28)_0%,transparent_42%)]"
        />
      )}
      <div
        className={cn(
          "relative z-10 mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-8 sm:py-10 md:pl-24",
          contentClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}

interface PageHeaderProps extends ComponentPropsWithoutRef<"div"> {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "mb-7 flex flex-wrap items-end justify-between gap-4",
        className,
      )}
      {...props}
    >
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
          {eyebrow}
        </p>
        <h1 className="mt-3 max-w-[780px] text-[30px] font-semibold leading-[1.08] tracking-normal text-foreground [text-wrap:balance] sm:text-[38px]">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-[660px] text-[15px] leading-6 text-foreground-secondary [text-wrap:pretty]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

interface MetricTileProps extends ComponentPropsWithoutRef<"div"> {
  value: string | number;
  label: string;
}

export function MetricTile({
  value,
  label,
  className,
  ...props
}: MetricTileProps) {
  return (
    <Surface
      variant="panel"
      radius="md"
      padding="md"
      className={className}
      {...props}
    >
      <p className="text-[24px] font-semibold leading-none text-foreground tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-[12px] text-foreground-secondary">{label}</p>
    </Surface>
  );
}
