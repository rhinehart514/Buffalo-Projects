/**
 * Button - Unified Design System
 * YC/SF minimalism + OpenAI buttery smooth animations
 * Best of both worlds: Fast, clear, AND delightful
 */

"use client";

import { motion } from "framer-motion";
import type { ComponentPropsWithoutRef } from "react";
import type React from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends Omit<ComponentPropsWithoutRef<"button">, 'onDrag' | 'onDragStart' | 'onDragEnd'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  block?: boolean;
}

const VARIANT_STYLES = {
  primary: `
    bg-white text-black
    hover:bg-white/90
    shadow-[0_1px_2px_rgba(0,0,0,0.25)]
    hover:shadow-[0_2px_8px_rgba(0,0,0,0.3)]
  `,
  secondary: `
    bg-white/10 text-white
    border border-white/10
    hover:bg-white/15 hover:border-white/20
    backdrop-blur-sm
  `,
  ghost: `
    text-white/60
    hover:text-white hover:bg-white/5
  `,
  danger: `
    bg-red-500 text-white
    hover:bg-red-600
    shadow-[0_1px_2px_rgba(0,0,0,0.25)]
  `,
} as const;

const SIZE_STYLES = {
  sm: "h-8 px-3 text-xs",      // 32px height, 12px text
  md: "h-9 px-4 text-sm",       // 36px height, 14px text
  lg: "h-10 px-5 text-[0.9375rem]", // 40px height, 15px text
} as const;

export function Button({
  variant = "primary",
  size = "md",
  isLoading = false,
  leftIcon,
  rightIcon,
  block,
  children,
  className,
  disabled,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || isLoading;

  const motionProps = isDisabled
    ? {}
    : {
        whileHover: { scale: 1.02 },
        whileTap: { scale: 0.98 },
        transition: ANIMATIONS.transition.quick,
      };

  return (
    // @ts-expect-error - Framer Motion types conflict with React HTMLAttributes for drag events
    <motion.button
      className={cn(
        // Base styles - YC/SF minimalism
        "group relative inline-flex items-center justify-center gap-2",
        "rounded-md font-medium",
        "transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
        "disabled:cursor-not-allowed disabled:opacity-50",
        // Variant styles
        VARIANT_STYLES[variant],
        // Size styles
        SIZE_STYLES[size],
        // Block styles
        block && "w-full",
        className
      )}
      disabled={isDisabled}
      {...motionProps}
      {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
    >
      {/* Loading spinner */}
      {isLoading && (
        <motion.svg
          className="h-4 w-4"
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
        </motion.svg>
      )}

      {/* Left icon */}
      {!isLoading && leftIcon && (
        <motion.span
          className="inline-flex"
          whileHover={{ scale: 1.1 }}
          transition={ANIMATIONS.transition.quick}
        >
          {leftIcon}
        </motion.span>
      )}

      {/* Button text */}
      <span className="relative">{children}</span>

      {/* Right icon */}
      {rightIcon && (
        <motion.span
          className="inline-flex"
          whileHover={{ scale: 1.1, x: 2 }}
          transition={ANIMATIONS.transition.quick}
        >
          {rightIcon}
        </motion.span>
      )}

      {/* Shimmer on primary hover */}
      {variant === "primary" && !isDisabled && (
        <motion.div
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-md"
          initial={{ opacity: 0 }}
          whileHover={{ opacity: 1 }}
        >
          <motion.div
            className="h-full w-full"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.4) 50%, transparent 100%)",
            }}
            animate={{
              x: ["-200%", "200%"],
            }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: "linear",
            }}
          />
        </motion.div>
      )}
    </motion.button>
  );
}
