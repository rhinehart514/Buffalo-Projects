/**
 * Button - ordinary product actions and icon controls.
 * Use ActionButton for expressive hero or onboarding CTAs.
 *
 * Calm motion: buttons change color / opacity only. No scale or icon motion
 * (per PRIMITIVES §1). The bubbly spring-press belongs to expressive content
 * objects and ActionButton, not ordinary chrome buttons.
 */

"use client";

import { Slot, Slottable } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { m } from "framer-motion";
import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";
import type React from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "group relative inline-flex items-center justify-center whitespace-nowrap",
    "rounded-button font-medium",
    "transition-[background-color,border-color,color,box-shadow,opacity] duration-150",
    "focus-blue",
    "disabled:cursor-not-allowed disabled:opacity-50",
    // SVG handling - ensures icons stay inline
    "[&_svg]:shrink-0 [&_svg]:inline-flex [&_svg]:items-center [&_svg]:justify-center",
  ],
  {
    variants: {
      variant: {
        // Canonical 6 (shadcn-canonical)
        primary:
          "bg-foreground text-background hover:bg-foreground/90 shadow-sm",
        secondary:
          "bg-foreground/[0.04] text-foreground border border-border hover:bg-foreground/[0.07] hover:border-border-hover",
        outline:
          "bg-transparent text-foreground border border-border hover:border-border-hover hover:bg-foreground/[0.04]",
        ghost:
          "border border-transparent text-foreground-secondary hover:text-foreground hover:bg-foreground/[0.04]",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm",
        link: "bg-transparent text-foreground-secondary underline underline-offset-4 decoration-foreground-secondary/30 hover:text-foreground hover:decoration-foreground/50 shadow-none border-none px-0",
        // Back-compat aliases — keep consumers compiling unchanged.
        default:
          "bg-foreground text-background hover:bg-foreground/90 shadow-sm",
        danger:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm",
      },
      size: {
        // Canonical 3 + icons. Coarse-pointer (touch) floors lift the 32px
        // controls to the 44px tap target without touching desktop density.
        sm: "h-8 px-3 text-xs gap-1.5 [&_svg]:size-4 pointer-coarse:min-h-11",
        md: "h-9 px-4 text-sm gap-2 [&_svg]:size-4",
        lg: "h-10 px-5 text-[0.9375rem] gap-2 [&_svg]:size-5",
        icon: "size-9 px-0 [&_svg]:size-4",
        "icon-sm":
          "size-8 px-0 [&_svg]:size-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        // Back-compat aliases
        default: "h-9 px-4 text-sm gap-2 [&_svg]:size-4",
        xs: "h-8 px-3 text-xs gap-1.5 [&_svg]:size-4 pointer-coarse:min-h-11",
        xl: "h-10 px-5 text-[0.9375rem] gap-2 [&_svg]:size-5",
        "icon-lg": "size-9 px-0 [&_svg]:size-4",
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
    const { onAnimationStart: _onAnimationStart, ...motionSafeProps } = props;
    const isDisabled = disabled || isLoading;

    const baseClassName = cn(
      buttonVariants({ variant, size, block }),
      className,
    );

    const loadingIndicator = isLoading ? (
      <m.svg
        aria-hidden
        className="shrink-0"
        viewBox="0 0 24 24"
        {...ANIMATIONS.variants.spin}
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="3"
          fill="none"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
        />
      </m.svg>
    ) : null;

    const leftIconNode =
      !isLoading && leftIcon ? (
        <span className="inline-flex shrink-0">{leftIcon}</span>
      ) : null;

    const rightIconNode = rightIcon ? (
      <span className="inline-flex shrink-0">{rightIcon}</span>
    ) : null;

    if (asChild) {
      return (
        <Slot className={baseClassName} {...props}>
          {loadingIndicator}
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
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        {...motionSafeProps}
      >
        {loadingIndicator}
        {leftIconNode}
        {children && <span className="relative inline-flex">{children}</span>}
        {rightIconNode}
      </button>
    );
  },
);

Button.displayName = "Button";
