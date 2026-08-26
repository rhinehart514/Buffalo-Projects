/**
 * Button - ordinary product actions and icon controls.
 * Buttons are intentionally solid and quiet. Product surfaces use this one
 * action language instead of route-specific glow, glass, or animated controls.
 */

"use client";

import { Slot, Slottable } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";
import type React from "react";

import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "bp-hover-control group relative inline-flex items-center justify-center whitespace-nowrap",
    "rounded-button font-medium",
    "border border-transparent transition-[background-color,border-color,color,opacity,transform,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] active:translate-y-px motion-reduce:transform-none motion-reduce:transition-none",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:cursor-not-allowed disabled:opacity-50",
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
        md: "h-9 px-4 text-sm gap-2 [&_svg]:size-4 pointer-coarse:min-h-11",
        lg: "h-10 px-5 text-[0.9375rem] gap-2 [&_svg]:size-5 pointer-coarse:min-h-11",
        icon: "size-9 px-0 [&_svg]:size-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        "icon-sm":
          "size-8 px-0 [&_svg]:size-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        // Back-compat aliases
        default:
          "h-9 px-4 text-sm gap-2 [&_svg]:size-4 pointer-coarse:min-h-11",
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

interface ButtonProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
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
      isLoading = false,
      leftIcon,
      rightIcon,
      block,
      asChild = false,
      children,
      className,
      disabled,
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || isLoading;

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

    if (asChild) {
      return (
        <Slot
          className={baseClassName}
          data-slot="button"
          aria-busy={isLoading || undefined}
          {...props}
        >
          {leftIconNode}
          {children && <Slottable>{children}</Slottable>}
          {rightIconNode}
        </Slot>
      );
    }

    return (
      <button
        ref={ref}
        className={baseClassName}
        data-slot="button"
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        {...props}
      >
        {leftIconNode}
        {children && <span className="relative inline-flex">{children}</span>}
        {rightIconNode}
      </button>
    );
  },
);

Button.displayName = "Button";
