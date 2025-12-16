"use client";

/**
 * Design System v2 - Card Component
 * "Effortless Premium" - The fundamental surface
 *
 * Clean, consistent, confident.
 * Full API compatibility with existing Card for seamless migration.
 */

import { motion, type HTMLMotionProps } from "framer-motion";
import React, { forwardRef } from "react";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Visual variants for different contexts
export type CardVariant =
  | "default"
  | "elevated"
  | "interactive"
  | "minimal"
  | "ghost"
  | "outline"
  | "feature"
  | "light";

// Padding options (both naming conventions supported)
export type CardPadding =
  | "none"
  | "xs"
  | "sm"
  | "md"
  | "lg"
  | "compact"
  | "default"
  | "spacious";

export interface CardProps extends Omit<HTMLMotionProps<"div">, "children"> {
  /** Visual variant */
  variant?: CardVariant;
  /** Padding variant */
  padding?: CardPadding;
  /** Enable hover animation */
  hoverable?: boolean;
  /** As a clickable card */
  clickable?: boolean;
  /** Enable animation (opposite of disableMotion) */
  animated?: boolean;
  /** Disable all animations */
  disableMotion?: boolean;
  children: React.ReactNode;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Variant styles - matches existing Card API
const variantStyles: Record<CardVariant, string> = {
  default: cn(
    "bg-[#0A0A0A]",
    "border border-[rgba(255,255,255,0.06)]",
    // Focus states for keyboard navigation
    "focus-visible:outline-none",
    "focus-visible:ring-2 focus-visible:ring-[#0070F3]/50",
    "focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  ),
  elevated: cn(
    "bg-[#0A0A0A]",
    "border border-[rgba(255,255,255,0.06)]",
    "shadow-lg shadow-black/20",
    // Focus states
    "focus-visible:outline-none",
    "focus-visible:ring-2 focus-visible:ring-[#0070F3]/50",
    "focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  ),
  interactive: cn(
    "bg-[#0A0A0A]",
    "border border-[rgba(255,255,255,0.06)]",
    "cursor-pointer",
    "hover:bg-[#141414]",
    "hover:border-[rgba(255,255,255,0.1)]",
    "hover:shadow-lg",
    // Focus states - extra visible for interactive cards
    "focus-visible:outline-none",
    "focus-visible:ring-2 focus-visible:ring-[#0070F3]",
    "focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  ),
  minimal: cn(
    "bg-transparent",
    "border border-[rgba(255,255,255,0.03)]",
    "hover:border-[rgba(255,255,255,0.08)]",
  ),
  ghost: cn(
    "bg-transparent",
    "border border-transparent",
    "hover:border-[rgba(255,255,255,0.06)]",
  ),
  outline: cn("bg-transparent", "border border-[rgba(255,255,255,0.1)]"),
  feature: cn(
    "border border-[#0070F3]/30",
    "bg-gradient-to-br from-[#0070F3]/10 via-[#0070F3]/5 to-transparent",
    "hover:border-[#0070F3]/50",
  ),
  light: cn(
    "border border-[rgba(255,255,255,0.06)]",
    "bg-[rgba(255,255,255,0.03)]",
    "text-white",
  ),
};

// Padding styles - supports both naming conventions
const paddingStyles: Record<CardPadding, string> = {
  none: "",
  xs: "p-3",
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
  // Aliases
  compact: "p-4",
  default: "p-6",
  spacious: "p-8",
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const Card = forwardRef<HTMLDivElement, CardProps>(
  (
    {
      className,
      variant = "default",
      padding = "default",
      hoverable = false,
      clickable = false,
      animated = true,
      disableMotion = false,
      children,
      ...props
    },
    ref,
  ) => {
    // Support both animated and disableMotion (opposite meanings)
    const shouldAnimate = animated && !disableMotion;
    const isInteractive = hoverable || clickable || variant === "interactive";

    return (
      <motion.div
        ref={ref}
        className={cn(
          // Base styles
          "relative rounded-xl",
          "transition-all duration-200",
          // Variant styles
          variantStyles[variant],
          // Padding
          paddingStyles[padding],
          // Interactive overrides (if not already interactive variant)
          variant !== "interactive" &&
            isInteractive && [
              "cursor-pointer",
              "hover:border-[rgba(255,255,255,0.1)]",
            ],
          className,
        )}
        // Motion - gentle lift on hover
        whileHover={
          shouldAnimate && isInteractive
            ? {
                y: -2,
                transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] },
              }
            : undefined
        }
        whileTap={
          shouldAnimate && clickable
            ? {
                scale: 0.98,
                transition: { duration: 0.1 },
              }
            : undefined
        }
        // Enter animation
        initial={shouldAnimate ? { opacity: 0, y: 12 } : false}
        animate={shouldAnimate ? { opacity: 1, y: 0 } : undefined}
        transition={
          shouldAnimate
            ? { duration: 0.3, ease: [0.23, 1, 0.32, 1] }
            : undefined
        }
        {...props}
      >
        {/* Glass overlay on hover for elevated feel */}
        {isInteractive && (
          <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br from-white/[0.02] to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        )}

        {/* Content */}
        <div className="relative z-10">{children}</div>
      </motion.div>
    );
  },
);

Card.displayName = "Card";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CARD HEADER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const CardHeader = forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex flex-col space-y-1.5", className)}
      {...props}
    >
      {children}
    </div>
  ),
);

CardHeader.displayName = "CardHeader";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CARD TITLE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface CardTitleProps
  extends React.HTMLAttributes<HTMLHeadingElement> {
  children: React.ReactNode;
}

export const CardTitle = forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ className, children, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn(
        "text-lg font-semibold text-white leading-tight tracking-tight",
        className,
      )}
      {...props}
    >
      {children}
    </h3>
  ),
);

CardTitle.displayName = "CardTitle";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CARD DESCRIPTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface CardDescriptionProps
  extends React.HTMLAttributes<HTMLParagraphElement> {
  children: React.ReactNode;
}

export const CardDescription = forwardRef<
  HTMLParagraphElement,
  CardDescriptionProps
>(({ className, children, ...props }, ref) => (
  <p ref={ref} className={cn("text-sm text-[#A3A3A3]", className)} {...props}>
    {children}
  </p>
));

CardDescription.displayName = "CardDescription";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CARD CONTENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const CardContent = forwardRef<HTMLDivElement, CardContentProps>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn("", className)} {...props}>
      {children}
    </div>
  ),
);

CardContent.displayName = "CardContent";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CARD FOOTER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const CardFooter = forwardRef<HTMLDivElement, CardFooterProps>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex items-center pt-4 border-t border-[rgba(255,255,255,0.06)]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  ),
);

CardFooter.displayName = "CardFooter";
