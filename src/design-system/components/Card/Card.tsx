"use client";

/**
 * Design System v2 - Card Component
 * "Effortless Premium" - One card style, used everywhere
 *
 * The fundamental surface. Clean, consistent, confident.
 */

import React, { forwardRef } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";

import { cn } from "@/lib/utils";

import { durationSeconds, easing } from "../../tokens";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type CardPadding = "compact" | "default" | "spacious" | "none";

export interface CardProps extends Omit<HTMLMotionProps<"div">, "children"> {
  /** Padding variant */
  padding?: CardPadding;
  /** Enable hover animation */
  hoverable?: boolean;
  /** As a clickable card */
  clickable?: boolean;
  /** Disable all animations */
  disableMotion?: boolean;
  children: React.ReactNode;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const paddingStyles: Record<CardPadding, string> = {
  none: "",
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
      padding = "default",
      hoverable = false,
      clickable = false,
      disableMotion = false,
      children,
      ...props
    },
    ref,
  ) => {
    const isInteractive = hoverable || clickable;

    return (
      <motion.div
        ref={ref}
        className={cn(
          // Base card styles - THE card
          "bg-[#0A0A0A]",
          "border border-[rgba(255,255,255,0.06)]",
          "rounded-xl",
          // Padding
          paddingStyles[padding],
          // Interactive styles
          isInteractive && [
            "transition-colors duration-150",
            "hover:border-[rgba(255,255,255,0.1)]",
          ],
          clickable && "cursor-pointer",
          className,
        )}
        // Motion - gentle lift on hover
        whileHover={
          !disableMotion && isInteractive
            ? {
                y: -2,
                transition: {
                  duration: durationSeconds.standard,
                  ease: easing.default,
                },
              }
            : undefined
        }
        whileTap={
          !disableMotion && clickable
            ? {
                scale: 0.98,
                transition: { duration: durationSeconds.micro },
              }
            : undefined
        }
        {...props}
      >
        {children}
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
