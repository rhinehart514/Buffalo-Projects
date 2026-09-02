/**
 * Button - ordinary product actions and icon controls.
 * Buttons are intentionally solid and quiet. Product surfaces use this one
 * action language instead of route-specific glow, glass, or animated controls.
 */

"use client";

import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cloneElement, forwardRef, isValidElement } from "react";
import type { ComponentPropsWithoutRef } from "react";
import type React from "react";

import { Check } from "@/icons";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "bp-hover-control group relative inline-flex items-center justify-center whitespace-nowrap",
    "rounded-button font-medium",
    "border border-transparent transition-[background-color,border-color,color,opacity,transform,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transform-none motion-reduce:transition-none",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:cursor-not-allowed disabled:opacity-50 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
    "data-[status=pending]:cursor-wait data-[status=success]:border-success/45 data-[status=success]:ring-1 data-[status=success]:ring-success/20",
    "data-[status=success]:duration-[var(--bp-motion-state)] data-[status=success]:ease-[var(--bp-ease-settle)]",
    // SVG handling - ensures icons stay inline
    "[&_svg]:shrink-0 [&_svg]:inline-flex [&_svg]:items-center [&_svg]:justify-center",
  ],
  {
    variants: {
      variant: {
        primary:
          "border-primary bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
        secondary:
          "border-border bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground",
        outline:
          "border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground",
        ghost:
          "text-foreground-secondary hover:bg-accent hover:text-accent-foreground",
        destructive:
          "border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90",
        link: "bp-hover-link !transform-none border-none bg-transparent px-0 text-foreground-secondary underline decoration-foreground-secondary/30 underline-offset-4 hover:text-foreground hover:decoration-foreground/50",
        // Back-compat aliases — keep consumers compiling unchanged.
        default:
          "border-primary bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
        danger:
          "border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90",
      },
      size: {
        // Canonical 3 + icons. Coarse-pointer (touch) floors lift the 32px
        // controls to the 44px tap target without touching desktop density.
        sm: "h-8 px-3 text-xs gap-1.5 [&_svg]:size-4 pointer-coarse:min-h-11",
        // The default keeps a 14px label inside a 34px control with 12px
        // inline padding: compact around short copy without crowding it.
        md: "h-[2.125rem] px-3 text-sm gap-1.5 [&_svg]:size-4 pointer-coarse:min-h-11",
        lg: "h-10 px-5 text-[0.9375rem] gap-2 [&_svg]:size-5 pointer-coarse:min-h-11",
        icon: "size-9 px-0 [&_svg]:size-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        "icon-sm":
          "size-8 px-0 [&_svg]:size-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        // Back-compat aliases
        default:
          "h-[2.125rem] px-3 text-sm gap-1.5 [&_svg]:size-4 pointer-coarse:min-h-11",
        xs: "h-8 px-3 text-xs gap-1.5 [&_svg]:size-4 pointer-coarse:min-h-11",
        xl: "h-10 px-5 text-[0.9375rem] gap-2 [&_svg]:size-5 pointer-coarse:min-h-11",
        "icon-lg":
          "size-9 px-0 [&_svg]:size-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
      },
      block: {
        true: "w-full",
      },
    },
    compoundVariants: [
      // Link ignores box sizing — it is inline text.
      { variant: "link", size: "sm", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "md", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "lg", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "default", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "xs", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "xl", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "icon", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "icon-sm", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "icon-lg", className: "h-auto p-0 gap-1.5" },
    ],
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

type ButtonVariant = NonNullable<
  VariantProps<typeof buttonVariants>["variant"]
>;
type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;
type ButtonStatus = "idle" | "pending" | "success";

interface ButtonProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /**
   * Resolve an action's visual feedback without adding a second success flag.
   * Omit this (or use `idle`) for the resting state; `pending` is disabled and
   * `success` is a short-lived, externally controlled confirmation state.
   */
  status?: ButtonStatus;
  /** @deprecated Use `status="pending"` so one state owns the lifecycle. */
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  block?: boolean;
  /**
   * Render the button as a child element (e.g., <a>, <Link>)
   * Enables semantic HTML while maintaining button styles
   * @example
   * <Button asChild>
   *   <Link href="/app">Now</Link>
   * </Button>
   */
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      status,
      isLoading = false,
      leftIcon,
      rightIcon,
      block,
      asChild = false,
      children,
      className,
      disabled,
      onClick,
      type,
      ...props
    },
    ref,
  ) => {
    const resolvedStatus: ButtonStatus | undefined =
      status ?? (isLoading ? "pending" : undefined);
    const isPending = resolvedStatus === "pending";
    const isDisabled = disabled || isPending;

    const baseClassName = cn(
      buttonVariants({ variant, size, block }),
      className,
    );

    const leftIconNode = leftIcon ? (
      <span className="inline-flex shrink-0">{leftIcon}</span>
    ) : null;

    const rightIconNode = rightIcon ? (
      <span className="inline-flex shrink-0">{rightIcon}</span>
    ) : null;

    // Keep the action's label and intrinsic width untouched while work is in
    // flight. A quiet, static signal is easier to scan than a looping glyph
    // and remains meaningful with reduced motion enabled.
    const statusIndicator = isPending ? (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1/2 h-0.5 w-5 -translate-x-1/2 rounded-full bg-current/60"
      />
    ) : resolvedStatus === "success" ? (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 inline-flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-current"
      >
        <Check className="size-3" strokeWidth={2.5} />
      </span>
    ) : null;

    const child =
      asChild && isValidElement<{ children?: React.ReactNode }>(children)
        ? children
        : undefined;

    const content = (
      <>
        <span
          className={cn(
            "inline-flex items-center gap-[inherit] transition-opacity duration-[var(--bp-motion-micro)] motion-reduce:transition-none",
            resolvedStatus === "success" && "opacity-0",
          )}
        >
          {leftIconNode}
          {asChild ? (
            child?.props.children
          ) : children !== null && children !== undefined ? (
            <span className="relative inline-flex">{children}</span>
          ) : null}
          {rightIconNode}
        </span>
        {statusIndicator}
      </>
    );

    // Base UI gives an explicitly rendered element's own children precedence
    // during prop merging. Replace them before composition so semantic links
    // retain Button's icons and status feedback.
    const renderElement = child
      ? cloneElement(child, undefined, content)
      : child;

    return useRender({
      defaultTagName: "button",
      render: renderElement,
      ref,
      props: {
        ...props,
        className: baseClassName,
        "data-slot": "button",
        "data-status": resolvedStatus === "idle" ? undefined : resolvedStatus,
        "aria-busy": isPending || undefined,
        "aria-disabled": asChild && isDisabled ? true : undefined,
        disabled: asChild ? undefined : isDisabled,
        type: asChild ? undefined : (type ?? "button"),
        onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
          if (isDisabled) {
            event.preventDefault();
            return;
          }
          onClick?.(event);
        },
        children: content,
      },
    });
  },
);

Button.displayName = "Button";
