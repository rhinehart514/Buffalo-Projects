/**
 * Badge - compact metadata, proof, status, and filter labels.
 */

"use client";

import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { isValidElement } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Brand logo slugs the badge can render in logo mode.
 * Each maps to a monochrome SVG path (24x24 viewBox) sourced from the
 * upstream simple-icons project (MIT). Rendered with `fill="currentColor"`
 * — deliberately NOT each brand's official hex — so a logo badge reads as a
 * quiet engraved mark, taking its color from the badge variant.
 */
export type BadgeLogo =
  | "github"
  | "npm"
  | "linkedin"
  | "devpost"
  | "mcp"
  | "terminal";

const BRAND_LOGO_PATHS: Record<BadgeLogo, string> = {
  github:
    "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
  npm: "M1.763 0C.786 0 0 .786 0 1.763v20.474C0 23.214.786 24 1.763 24h20.474c.977 0 1.763-.786 1.763-1.763V1.763C24 .786 23.214 0 22.237 0zM5.13 5.323l13.837.019-.009 13.836h-3.464l.01-10.382h-3.456L12.04 19.17H5.113z",
  linkedin:
    "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  devpost:
    "M6.002 1.61L0 12.004 6.002 22.39h11.996L24 12.004 17.998 1.61zm1.593 4.084h3.947c3.605 0 6.276 1.695 6.276 6.31 0 4.436-3.21 6.302-6.456 6.302H7.595zm2.517 2.449v7.714h1.241c2.646 0 3.862-1.55 3.862-3.861.009-2.569-1.096-3.853-3.767-3.853z",
  mcp: "M15.688 2.343a2.588 2.588 0 0 0-3.61 0l-9.626 9.44a.863.863 0 0 1-1.203 0 .823.823 0 0 1 0-1.18l9.626-9.44a4.313 4.313 0 0 1 6.016 0 4.116 4.116 0 0 1 1.204 3.54 4.3 4.3 0 0 1 3.609 1.18l.05.05a4.115 4.115 0 0 1 0 5.9l-8.706 8.537a.274.274 0 0 0 0 .393l1.788 1.754a.823.823 0 0 1 0 1.18.863.863 0 0 1-1.204 0l-1.788-1.753a1.92 1.92 0 0 1 0-2.754l8.707-8.538a2.47 2.47 0 0 0 0-3.54l-.05-.049a2.588 2.588 0 0 0-3.607-.003l-7.172 7.034-.002.002-.098.097a.863.863 0 0 1-1.204 0 .823.823 0 0 1 0-1.18l7.273-7.133a2.47 2.47 0 0 0-.003-3.537z",
  terminal:
    "M21.038 4.9H2.962a.96.96 0 0 0-.962.96v12.28c0 .531.43.96.962.96h18.076a.96.96 0 0 0 .962-.96V5.86a.96.96 0 0 0-.962-.96zM5.04 8.32l2.74 2.74a.48.48 0 0 1 0 .678l-2.74 2.74a.48.48 0 0 1-.679-.678l2.401-2.401-2.401-2.4a.48.48 0 1 1 .679-.68zm7.2 6.36H9.36a.48.48 0 1 1 0-.96h2.88a.48.48 0 0 1 0 .96z",
};

/**
 * Renders a brand/source logo as a monochrome inline SVG that inherits
 * `currentColor`, sized to the badge's existing icon slot
 * (`[&_svg]:size-3.5` / `[&_svg]:size-3`).
 */
function BrandLogo({ logo }: { logo: BadgeLogo }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <path d={BRAND_LOGO_PATHS[logo]} />
    </svg>
  );
}

export const badgeVariants = cva(
  [
    "inline-flex items-center justify-center rounded-badge border border-border/80 font-medium",
    "whitespace-nowrap leading-none transition-[background-color,border-color,color,opacity,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
    "focus-blue",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "border-transparent bg-foreground text-background",
        secondary: "border-border bg-transparent text-foreground-secondary",
        success: "border-success/20 bg-success text-success-foreground",
        warning: "border-warning/20 bg-warning text-warning-foreground",
        info: "border-border bg-transparent text-foreground",
        destructive:
          "border-destructive/20 bg-destructive text-destructive-foreground",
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
      disabled: {
        true: "pointer-events-none opacity-50",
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
  asChild?: boolean;
  dotClassName?: string;
  animated?: boolean;
  /**
   * Logo mode: render a monochrome brand/source mark in the icon slot. The
   * logo inherits the badge's `currentColor` (variant-driven), so it reads as
   * a quiet engraved mark rather than a wall of brand color. Ignored
   * when `asChild` is set (the consumer owns the single child element then).
   */
  logo?: BadgeLogo;
}

export function Badge({
  className,
  variant,
  size,
  appearance,
  shape,
  asChild = false,
  disabled,
  animated: _animated,
  logo,
  children,
  ...props
}: BadgeProps) {
  const child =
    asChild && isValidElement<{ children?: ReactNode }>(children)
      ? children
      : undefined;

  return useRender({
    defaultTagName: "span",
    render: child,
    props: {
      "data-slot": "badge",
      "aria-disabled": disabled || undefined,
      className: cn(
        badgeVariants({ variant, size, appearance, shape, disabled }),
        className,
      ),
      ...props,
      children: asChild ? (
        child?.props.children
      ) : (
        <>
          {logo ? <BrandLogo logo={logo} /> : null}
          {children}
        </>
      ),
    },
  });
}
