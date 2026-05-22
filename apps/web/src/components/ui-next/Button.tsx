/**
 * Button - ordinary product actions and icon controls.
 * Use ActionButton for expressive hero or onboarding CTAs.
 */

"use client";

import { Slot, Slottable } from "@radix-ui/react-slot";
import { m } from "framer-motion";
import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";
import type React from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type CoreButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "link";
type ButtonVariant = CoreButtonVariant | "default" | "outline" | "destructive";
type ButtonSize =
  | "xs"
  | "sm"
  | "md"
  | "lg"
  | "xl"
  | "default"
  | "icon"
  | "icon-sm"
  | "icon-lg";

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

const VARIANT_STYLES = {
  primary: `
    bg-foreground text-background
    hover:bg-foreground/90
    shadow-sm
  `,
  secondary: `
    bg-background text-foreground
    border border-border
    hover:bg-muted hover:border-border-hover
  `,
  ghost: `
    text-foreground-secondary
    hover:text-foreground hover:bg-muted
  `,
  danger: `
    bg-destructive text-destructive-foreground
    hover:bg-destructive/90
    shadow-sm
  `,
  link: `
    bg-transparent text-foreground-secondary underline underline-offset-4 decoration-foreground-secondary/30
    hover:text-foreground hover:decoration-foreground/50
    shadow-none border-none px-0
  `,
} as const satisfies Record<CoreButtonVariant, string>;

const SIZE_STYLES: Record<ButtonSize, string> = {
  xs: "h-7 px-2.5 text-xs gap-1.5 [&_svg]:size-3.5",
  sm: "h-8 px-3 text-xs gap-1.5 [&_svg]:size-4",
  md: "h-9 px-4 text-sm gap-2 [&_svg]:size-4",
  lg: "h-10 px-5 text-[0.9375rem] gap-2 [&_svg]:size-5",
  xl: "h-12 px-6 text-base gap-2.5 [&_svg]:size-5",
  default: "h-9 px-4 text-sm gap-2 [&_svg]:size-4",
  icon: "size-9 px-0 rounded-button [&_svg]:size-4",
  "icon-sm": "size-8 px-0 rounded-button [&_svg]:size-4",
  "icon-lg": "size-11 px-0 rounded-button [&_svg]:size-5",
};

const BUTTON_VARIANT_MAP: Record<ButtonVariant, CoreButtonVariant> = {
  primary: "primary",
  secondary: "secondary",
  ghost: "ghost",
  danger: "danger",
  link: "link",
  default: "primary",
  outline: "secondary",
  destructive: "danger",
};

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
    const resolvedVariant = BUTTON_VARIANT_MAP[variant];
    const isLinkVariant = resolvedVariant === "link";
    const sizeClasses = isLinkVariant
      ? "h-auto p-0 text-sm gap-1.5"
      : SIZE_STYLES[size];

    const motionProps =
      isDisabled || isLinkVariant
        ? {}
        : {
            whileHover: { scale: 1.02 },
            whileTap: { scale: 0.98 },
            transition: ANIMATIONS.transition.micro,
          };

    const baseClassName = cn(
      // Base styles
      "group relative inline-flex items-center justify-center whitespace-nowrap",
      "rounded-button font-medium",
      "transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-150",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      "disabled:cursor-not-allowed disabled:opacity-50",
      // SVG handling - ensures icons stay inline
      "[&_svg]:shrink-0",
      "[&_svg]:inline-flex",
      "[&_svg]:items-center",
      "[&_svg]:justify-center",
      // Variant styles
      VARIANT_STYLES[resolvedVariant],
      // Size styles
      sizeClasses,
      // Block styles
      block && "w-full",
      className,
    );

    const loadingIndicator = isLoading ? (
      <m.svg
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
        <m.span
          className="inline-flex shrink-0"
          whileHover={{ scale: 1.1 }}
          transition={ANIMATIONS.transition.micro}
        >
          {leftIcon}
        </m.span>
      ) : null;

    const rightIconNode = rightIcon ? (
      <m.span
        className="inline-flex shrink-0"
        whileHover={{ scale: 1.1, x: 2 }}
        transition={ANIMATIONS.transition.micro}
      >
        {rightIcon}
      </m.span>
    ) : null;

    const buttonContent = (
      <>
        {loadingIndicator}
        {leftIconNode}
        {children && <span className="relative inline-flex">{children}</span>}
        {rightIconNode}
      </>
    );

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
      <m.button
        ref={ref}
        className={baseClassName}
        disabled={isDisabled}
        {...motionProps}
        {...motionSafeProps}
      >
        {buttonContent}
      </m.button>
    );
  },
);

Button.displayName = "Button";
