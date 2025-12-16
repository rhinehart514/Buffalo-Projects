"use client";

/**
 * Design System v2 - Button Component
 * "Effortless Premium" - Solid, responsive, confident
 *
 * The most used component. Must feel perfect.
 */

import React, { forwardRef } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";

import { cn } from "@/lib/utils";

import { durationSeconds } from "../../tokens";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children: React.ReactNode;
  /** Disable motion (for reduced motion preference) */
  disableMotion?: boolean;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const variantStyles: Record<ButtonVariant, string> = {
  primary: cn(
    "bg-[#0070F3] text-white",
    "hover:bg-[#0060DF]",
    "active:bg-[#0050C0]",
    "focus-visible:ring-2 focus-visible:ring-[#0070F3]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  ),
  secondary: cn(
    "bg-[#0A0A0A] text-white",
    "border border-[rgba(255,255,255,0.06)]",
    "hover:border-[rgba(255,255,255,0.1)] hover:bg-[#141414]",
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
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-10 px-5 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2.5",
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
      leftIcon,
      rightIcon,
      children,
      disabled,
      disableMotion = false,
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;

    return (
      <motion.button
        ref={ref}
        className={cn(
          // Base styles
          "relative inline-flex items-center justify-center",
          "font-medium rounded-md",
          "transition-colors duration-150",
          "outline-none",
          "select-none",
          // Variant styles
          variantStyles[variant],
          // Size styles
          sizeStyles[size],
          // Disabled styles
          isDisabled && "opacity-50 cursor-not-allowed pointer-events-none",
          className,
        )}
        disabled={isDisabled}
        // Motion - feels solid on press
        whileTap={!disableMotion && !isDisabled ? { scale: 0.97 } : undefined}
        whileHover={!disableMotion && !isDisabled ? { y: -1 } : undefined}
        transition={{ duration: durationSeconds.micro }}
        {...props}
      >
        {/* Loading spinner */}
        {loading && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner className="w-4 h-4" />
          </span>
        )}

        {/* Content */}
        <span
          className={cn(
            "inline-flex items-center justify-center gap-inherit",
            loading && "invisible",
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
