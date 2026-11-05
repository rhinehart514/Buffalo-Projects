/** Surface owns panel geometry and material; callers own layout. */

import { cva, type VariantProps } from "class-variance-authority";
import { createElement } from "react";
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

import { surfaceGeometry } from "./surfaceGeometry";

import { cn } from "@/lib/utils";

const surfaceVariants = cva("ui-surface", {
  variants: {
    variant: {
      panel: "",
      raised: "ui-surface-raised",
      accent: "ui-surface-selected",
    },
    radius: surfaceGeometry.radius,
    padding: surfaceGeometry.padding,
  },
  defaultVariants: { variant: "panel", radius: "lg", padding: "lg" },
});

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
  className,
  children,
  ...props
}: SurfaceProps<T>) {
  const Component = as ?? "div";

  return createElement(
    Component,
    {
      "data-slot": "surface",
      "data-variant": variant ?? "panel",
      "data-radius": radius ?? "lg",
      "data-padding": padding ?? "lg",
      className: cn(surfaceVariants({ variant, radius, padding }), className),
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
   * beside it. When omitted, PageShell keeps its legacy `md:pl-6` gutter so a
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
      data-slot="page-shell-content"
      className={cn(
        // The content column. With no `nav`, keep the legacy centered gutter
        // (the route layout owns the rail). With a `nav`, the flex parent owns
        // spacing, so drop the auto-margins and the left gutter.
        "relative z-10 w-full px-6 py-6 sm:px-6 sm:py-6",
        nav ? "min-w-0 flex-1" : "mx-auto max-w-[1180px] md:pl-6",
        contentClassName,
      )}
    >
      {header}
      {children}
    </div>
  );

  return (
    <div
      data-slot="page-shell"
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
          data-slot="page-shell-ambient"
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--muted)/0.28)_0%,transparent_42%)]"
        />
      )}
      {nav ? (
        <div
          data-slot="page-shell-layout"
          className="relative z-10 mx-auto flex w-full max-w-[1180px] gap-6 sm:gap-8"
        >
          <div
            data-slot="page-shell-navigation"
            className="hidden shrink-0 py-6 sm:py-6 md:block"
          >
            {nav}
          </div>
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
      data-slot="page-header"
      className={cn(
        "mb-8 flex flex-wrap items-end justify-between gap-6",
        className,
      )}
      {...props}
    >
      <div data-slot="page-header-copy">
        <p data-slot="page-header-eyebrow" className="eyebrow-strong">
          {eyebrow}
        </p>
        <h1
          data-slot="page-header-title"
          className="mt-4 max-w-[780px] text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-foreground [text-wrap:balance] sm:text-[42px]"
        >
          {title}
        </h1>
        {description && (
          <p
            data-slot="page-header-description"
            className="mt-4 max-w-[660px] text-[15px] leading-6 text-foreground-secondary [text-wrap:pretty]"
          >
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div data-slot="page-header-actions" className="flex flex-wrap gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}
