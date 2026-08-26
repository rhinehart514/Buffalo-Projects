/**
 * Surface — the flat base panel everything builds on.
 *
 * Hairline border on a content background; elevation steps come from a
 * stronger border, never a box-shadow or translucent material. `Card` is a Surface preset for a single
 * inspectable object; `PageShell` / `PageHeader` / `MetricTile` compose on it.
 */

import { cva, type VariantProps } from "class-variance-authority";
import { createElement } from "react";
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

import { cn } from "@/lib/utils";

const surfaceVariants = cva(
  "relative border bg-card text-card-foreground transition-[background-color,border-color,box-shadow,transform] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transform-none motion-reduce:transition-none",
  {
    variants: {
      // Surface stays flat — elevation is a border
      // step, never a resting shadow. Depth/atmosphere lives in the Bento
      // expressive register (RecordCard/BentoTile) and on focal content
      // objects that opt into `shadow-card` locally.
      variant: {
        panel: "border-border bg-card",
        raised: "border-border-hover/60 bg-card",
        solid: "border-border bg-card",
        accent: "border-border-hover/50 bg-muted/45",
        ghost: "border-transparent bg-transparent",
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
        true: "bp-hover-surface hover:border-border-hover hover:bg-muted/45",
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
      "data-slot": "surface",
      "data-interactive": interactive || undefined,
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
  /**
   * Desktop navigation rail (e.g. `Rail`). When provided, PageShell owns the
   * responsive switch: the rail shows on `md+` and the content column flows
   * beside it. When omitted, PageShell keeps its legacy `md:pl-24` gutter so a
   * nav rendered by the route layout (today's `SidebarDock`) still gets room.
   */
  nav?: ReactNode;
  /** Page header — typically `<PageHeader …/>`. Renders above `children`. */
  header?: ReactNode;
  /**
   * Mobile primary-action dock (`MobileActionDock`). Fixed to the thumb zone,
   * `md:hidden` by its own styles. Rendered outside the content column.
   */
  mobileDock?: ReactNode;
}

export function PageShell({
  children,
  ambient = "none",
  className,
  contentClassName,
  nav,
  header,
  mobileDock,
  ...props
}: PageShellProps) {
  const content = (
    <div
      className={cn(
        // The content column. With no `nav`, keep the legacy centered gutter
        // (the route layout owns the rail). With a `nav`, the flex parent owns
        // spacing, so drop the auto-margins and the left gutter.
        "relative z-10 w-full px-4 py-8 sm:px-8 sm:py-10",
        nav ? "min-w-0 flex-1" : "mx-auto max-w-[1180px] md:pl-24",
        contentClassName,
      )}
    >
      {header}
      {children}
    </div>
  );

  return (
    <div
      className={cn(
        // `overflow-clip` (not `hidden`) so the ambient gradient + any
        // horizontal bleed are clipped WITHOUT establishing a scroll
        // container — `overflow:hidden` here silently breaks `position:
        // sticky` on descendants (e.g. the project page's Record rail),
        // pinning stickiness to a non-scrolling box instead of the viewport.
        "relative min-h-screen overflow-clip bg-background text-foreground",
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
      {nav ? (
        <div className="relative z-10 mx-auto flex w-full max-w-[1180px] gap-6 sm:gap-8">
          <div className="hidden shrink-0 py-8 sm:py-10 md:block">{nav}</div>
          {content}
        </div>
      ) : (
        content
      )}
      {mobileDock}
    </div>
  );
}

interface PageHeaderProps extends ComponentPropsWithoutRef<"div"> {
  eyebrow: string;
  title: string;
  description?: ReactNode;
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
        <p className="eyebrow-strong">{eyebrow}</p>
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
