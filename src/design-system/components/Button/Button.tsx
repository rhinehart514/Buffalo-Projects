"use client";

/**
 * Design System v2 - Button Component
 * "Effortless Premium" - Solid, responsive, confident
 *
 * The most used component. Must feel perfect.
 * Full API compatibility with existing Button for seamless migration.
 */

import { Slot } from "@radix-ui/react-slot";
import { motion } from "framer-motion";
import React, { forwardRef } from "react";

import { spring } from "../../tokens";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Core variants with distinct styles
type CoreVariant = "primary" | "secondary" | "ghost" | "danger" | "link";

// Full variant set including aliases for backwards compatibility
export type ButtonVariant = CoreVariant | "default" | "outline" | "destructive";

// Extended size options including icon variants
export type ButtonSize =
  | "xs"
  | "sm"
  | "md"
  | "lg"
  | "xl"
  | "default"
  | "icon"
  | "icon-sm"
  | "icon-lg";

// Base HTML button props without drag events (conflict with framer-motion)
type BaseButtonProps = Omit<
  React.ComponentPropsWithoutRef<"button">,
  "onDrag" | "onDragStart" | "onDragEnd"
>;

export interface ButtonProps extends BaseButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Loading state - shows spinner */
  loading?: boolean;
  /** Alias for loading (backwards compatibility) */
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
  /** Full width button */
  block?: boolean;
  /** Disable motion (for reduced motion preference) */
  disableMotion?: boolean;
  /**
   * Render as child element (polymorphic)
   * Enables wrapping Link, anchor, etc with button styles
   * @example
   * <Button asChild>
   *   <Link href="/dashboard">Go</Link>
   * </Button>
   */
  asChild?: boolean;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Core variant styles (5 distinct visual styles)
const coreVariantStyles: Record<CoreVariant, string> = {
  primary: cn(
    "bg-[#0070F3] text-white",
    "hover:bg-[#0060DF]",
    "active:bg-[#0050C0]",
    "focus-visible:ring-2 focus-visible:ring-[#0070F3]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  ),
  secondary: cn(
    "bg-[#0A0A0A] text-white",
    "border border-[rgba(255,255,255,0.1)]",
    "hover:border-[rgba(255,255,255,0.2)] hover:bg-[#141414]",
    "active:bg-[#1A1A1A]",
    "focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  ),
  ghost: cn(
    "bg-transparent text-[#A3A3A3]",
    "hover:text-white hover:bg-[rgba(255,255,255,0.05)]",
    "active:bg-[rgba(255,255,255,0.08)]",
    "focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  ),
  danger: cn(
    "bg-[#EF4444] text-white",
    "hover:bg-[#DC2626]",
    "active:bg-[#B91C1C]",
    "focus-visible:ring-2 focus-visible:ring-[#EF4444]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  ),
  link: cn(
    "bg-transparent text-[#A3A3A3] underline underline-offset-4 decoration-[#525252]",
    "hover:text-white hover:decoration-white/60",
    "active:text-white/80",
    "px-0 h-auto",
    "focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  ),
};

// Map extended variants to core variants
const variantMap: Record<ButtonVariant, CoreVariant> = {
  primary: "primary",
  secondary: "secondary",
  ghost: "ghost",
  danger: "danger",
  link: "link",
  // Aliases
  default: "primary",
  outline: "secondary",
  destructive: "danger",
};

// Size styles with icon variants
const sizeStyles: Record<ButtonSize, string> = {
  xs: "h-7 px-2.5 text-xs gap-1.5 [&_svg]:size-3.5",
  sm: "h-8 px-3 text-sm gap-1.5 [&_svg]:size-4",
  md: "h-10 px-4 text-sm gap-2 [&_svg]:size-4",
  lg: "h-11 px-5 text-base gap-2 [&_svg]:size-5",
  xl: "h-12 px-6 text-base gap-2.5 [&_svg]:size-5",
  default: "h-10 px-4 text-sm gap-2 [&_svg]:size-4",
  icon: "h-10 w-10 px-0 [&_svg]:size-5",
  "icon-sm": "h-8 w-8 px-0 [&_svg]:size-4",
  "icon-lg": "h-12 w-12 px-0 [&_svg]:size-5",
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      isLoading, // backwards compat alias
      leftIcon,
      rightIcon,
      children,
      disabled,
      block = false,
      disableMotion = false,
      asChild = false,
      ...props
    },
    ref,
  ) => {
    // Support both loading and isLoading props
    const isLoadingState = loading || isLoading || false;
    const isDisabled = disabled || isLoadingState;

    // Resolve variant alias to core variant
    const resolvedVariant = variantMap[variant];
    const isLinkVariant = resolvedVariant === "link";

    // Link variant ignores size padding
    const sizeClasses = isLinkVariant
      ? "h-auto px-0 text-sm gap-1.5"
      : sizeStyles[size];

    // Base className for all rendering modes
    const baseClassName = cn(
      // Base styles
      "relative inline-flex items-center justify-center",
      "font-medium rounded-md",
      "transition-colors duration-150",
      "outline-none",
      "select-none",
      // SVG handling
      "[&_svg]:shrink-0",
      // Variant styles
      coreVariantStyles[resolvedVariant],
      // Size styles
      sizeClasses,
      // Block mode
      block && "w-full",
      // Disabled styles
      isDisabled && "opacity-50 cursor-not-allowed pointer-events-none",
      className,
    );

    // Polymorphic rendering with Radix Slot
    if (asChild) {
      return (
        <Slot ref={ref} className={baseClassName} {...props}>
          {children}
        </Slot>
      );
    }

    return (
      // @ts-expect-error - Framer Motion types conflict with React HTMLAttributes for animation events
      <motion.button
        ref={ref}
        className={baseClassName}
        disabled={isDisabled}
        // Motion - feels solid on press with spring physics
        whileTap={
          !disableMotion && !isDisabled && !isLinkVariant
            ? { scale: 0.97 }
            : undefined
        }
        whileHover={
          !disableMotion && !isDisabled && !isLinkVariant
            ? { y: -1 }
            : undefined
        }
        // Spring physics for premium feel
        transition={spring.snappy}
        {...props}
      >
        {/* Loading spinner */}
        {isLoadingState && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner className="w-4 h-4" />
          </span>
        )}

        {/* Content */}
        <span
          className={cn(
            "inline-flex items-center justify-center gap-inherit",
            isLoadingState && "invisible",
          )}
        >
          {leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
          {children}
          {rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
        </span>
      </motion.button>
    );
  },
);

Button.displayName = "Button";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SPINNER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn("animate-spin", className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}
