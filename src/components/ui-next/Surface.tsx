import { cva, type VariantProps } from "class-variance-authority";
import { createElement } from "react";
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

import { cn } from "@/lib/utils";

const surfaceVariants = cva(
  "relative border text-foreground transition-colors duration-200",
  {
    variants: {
      variant: {
        glass:
          "border-glass-border bg-glass-fill shadow-2xl shadow-black/20 backdrop-blur-surface",
        panel: "border-glass-border bg-glass-fill-elevated shadow-inner",
        raised:
          "border-glass-border-strong bg-glass-fill-strong shadow-2xl shadow-black/25 backdrop-blur-surface",
        solid: "border-glass-border bg-surface-elevated shadow-inner",
        accent:
          "border-glass-accent-border bg-primary-subtle shadow-xl shadow-primary/10 backdrop-blur-surface",
        ghost: "border-transparent bg-transparent shadow-none",
      },
      radius: {
        sm: "rounded-[12px]",
        md: "rounded-[16px]",
        lg: "rounded-[20px]",
        xl: "rounded-[24px]",
      },
      padding: {
        none: "p-0",
        sm: "p-3",
        md: "p-4",
        lg: "p-5",
        xl: "p-6",
      },
      interactive: {
        true: "hover:border-glass-border-hover hover:bg-glass-fill-strong",
      },
    },
    defaultVariants: {
      variant: "glass",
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
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-[-280px] h-[680px] w-[900px] -translate-x-1/2 rounded-full"
            style={{
              background:
                "radial-gradient(circle, hsl(var(--glow-accent)) 0%, hsl(var(--primary-subtle)) 38%, transparent 70%)",
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-[-420px] right-[-220px] h-[760px] w-[760px] rounded-full"
            style={{
              background:
                "radial-gradient(circle, hsl(var(--glass-fill-strong)) 0%, transparent 64%)",
            }}
          />
        </>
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
        <h1 className="mt-3 max-w-[780px] text-[34px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[44px]">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-[660px] text-[15px] leading-6 text-foreground-secondary">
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
      <p className="text-[24px] font-semibold leading-none text-foreground">
        {value}
      </p>
      <p className="mt-1 text-[12px] text-foreground-secondary">{label}</p>
    </Surface>
  );
}
