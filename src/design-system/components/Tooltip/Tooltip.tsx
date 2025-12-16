"use client";

/**
 * Design System v2 - Tooltip Component
 * "Effortless Premium" - Information on demand, never intrusive
 *
 * Smooth entrance, proper positioning, helpful hints.
 * Uses portal to escape overflow constraints.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

import { durationSeconds } from "../../tokens";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type TooltipPosition = "top" | "bottom" | "left" | "right";
export type TooltipAlign = "start" | "center" | "end";

export interface TooltipProps {
  /** Tooltip content */
  content: React.ReactNode;
  /** Element to attach tooltip to */
  children: React.ReactElement;
  /** Position relative to trigger */
  position?: TooltipPosition;
  /** Alignment along the position axis */
  align?: TooltipAlign;
  /** Delay before showing (ms) */
  delay?: number;
  /** Whether tooltip is disabled */
  disabled?: boolean;
  /** Max width of tooltip */
  maxWidth?: number;
  /** Custom className for tooltip */
  className?: string;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// POSITION CALCULATIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const OFFSET = 8; // Gap between trigger and tooltip

function calculatePosition(
  triggerRect: DOMRect,
  tooltipRect: DOMRect,
  position: TooltipPosition,
  align: TooltipAlign,
): { top: number; left: number } {
  let top = 0;
  let left = 0;

  // Calculate base position
  switch (position) {
    case "top":
      top = triggerRect.top - tooltipRect.height - OFFSET;
      break;
    case "bottom":
      top = triggerRect.bottom + OFFSET;
      break;
    case "left":
      left = triggerRect.left - tooltipRect.width - OFFSET;
      break;
    case "right":
      left = triggerRect.right + OFFSET;
      break;
  }

  // Calculate alignment
  if (position === "top" || position === "bottom") {
    switch (align) {
      case "start":
        left = triggerRect.left;
        break;
      case "center":
        left = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
        break;
      case "end":
        left = triggerRect.right - tooltipRect.width;
        break;
    }
  } else {
    switch (align) {
      case "start":
        top = triggerRect.top;
        break;
      case "center":
        top = triggerRect.top + (triggerRect.height - tooltipRect.height) / 2;
        break;
      case "end":
        top = triggerRect.bottom - tooltipRect.height;
        break;
    }
  }

  // Add scroll offset
  top += window.scrollY;
  left += window.scrollX;

  return { top, left };
}

// Animation origins based on position
const animationOrigins: Record<TooltipPosition, { x: number; y: number }> = {
  top: { x: 0, y: 4 },
  bottom: { x: 0, y: -4 },
  left: { x: 4, y: 0 },
  right: { x: -4, y: 0 },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TOOLTIP COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function Tooltip({
  content,
  children,
  position = "top",
  align = "center",
  delay = 200,
  disabled = false,
  maxWidth = 250,
  className,
}: TooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const [isMounted, setIsMounted] = useState(false);

  // Handle SSR
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    if (triggerRef.current && tooltipRef.current) {
      const triggerRect = triggerRef.current.getBoundingClientRect();
      const tooltipRect = tooltipRef.current.getBoundingClientRect();
      const newCoords = calculatePosition(triggerRect, tooltipRect, position, align);
      setCoords(newCoords);
    }
  }, [position, align]);

  const showTooltip = useCallback(() => {
    if (disabled) {
      return;
    }
    timeoutRef.current = setTimeout(() => {
      setIsVisible(true);
    }, delay);
  }, [delay, disabled]);

  const hideTooltip = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsVisible(false);
  }, []);

  // Update position when visible
  useEffect(() => {
    if (isVisible) {
      updatePosition();
      // Also update on scroll/resize
      window.addEventListener("scroll", updatePosition, true);
      window.addEventListener("resize", updatePosition);
      return () => {
        window.removeEventListener("scroll", updatePosition, true);
        window.removeEventListener("resize", updatePosition);
      };
    }
    return undefined;
  }, [isVisible, updatePosition]);

  // Clone child to attach ref and events
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const childProps = children.props as Record<string, unknown>;
  const trigger = React.cloneElement(children, {
    ref: triggerRef,
    onMouseEnter: (e: React.MouseEvent) => {
      showTooltip();
      if (typeof childProps["onMouseEnter"] === "function") {
        (childProps["onMouseEnter"] as (e: React.MouseEvent) => void)(e);
      }
    },
    onMouseLeave: (e: React.MouseEvent) => {
      hideTooltip();
      if (typeof childProps["onMouseLeave"] === "function") {
        (childProps["onMouseLeave"] as (e: React.MouseEvent) => void)(e);
      }
    },
    onFocus: (e: React.FocusEvent) => {
      showTooltip();
      if (typeof childProps["onFocus"] === "function") {
        (childProps["onFocus"] as (e: React.FocusEvent) => void)(e);
      }
    },
    onBlur: (e: React.FocusEvent) => {
      hideTooltip();
      if (typeof childProps["onBlur"] === "function") {
        (childProps["onBlur"] as (e: React.FocusEvent) => void)(e);
      }
    },
  });

  const origin = animationOrigins[position];

  const tooltipElement = (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          ref={tooltipRef}
          className={cn(
            "fixed z-[9999]",
            "px-3 py-2",
            "bg-[#1A1A1A]",
            "border border-[rgba(255,255,255,0.1)]",
            "rounded-lg",
            "shadow-xl",
            "text-sm text-white",
            "pointer-events-none",
            className,
          )}
          style={{
            top: coords.top,
            left: coords.left,
            maxWidth,
          }}
          initial={{ opacity: 0, x: origin.x, y: origin.y, scale: 0.95 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: durationSeconds.fast, ease: "easeOut" }}
        >
          {content}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      {trigger}
      {isMounted && createPortal(tooltipElement, document.body)}
    </>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INFO TOOLTIP - For help icons
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface InfoTooltipProps extends Omit<TooltipProps, "children"> {
  /** Icon size */
  size?: "sm" | "md" | "lg";
}

const iconSizes = {
  sm: "w-3.5 h-3.5",
  md: "w-4 h-4",
  lg: "w-5 h-5",
};

export function InfoTooltip({
  content,
  size = "md",
  ...tooltipProps
}: InfoTooltipProps) {
  return (
    <Tooltip content={content} {...tooltipProps}>
      <button
        type="button"
        className={cn(
          "inline-flex items-center justify-center",
          "text-[#525252] hover:text-[#A3A3A3]",
          "transition-colors duration-150",
          "cursor-help",
        )}
      >
        <svg
          className={iconSizes[size]}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </button>
    </Tooltip>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TOOLTIP CONTENT HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface TooltipTitleProps {
  children: React.ReactNode;
  className?: string;
}

export function TooltipTitle({ children, className }: TooltipTitleProps) {
  return (
    <div className={cn("font-semibold text-white mb-1", className)}>
      {children}
    </div>
  );
}

export interface TooltipDescriptionProps {
  children: React.ReactNode;
  className?: string;
}

export function TooltipDescription({ children, className }: TooltipDescriptionProps) {
  return (
    <div className={cn("text-[#A3A3A3] text-xs", className)}>{children}</div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// KEYBOARD SHORTCUT TOOLTIP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface ShortcutTooltipProps extends Omit<TooltipProps, "content"> {
  /** Action name */
  label: string;
  /** Keyboard shortcut keys */
  shortcut: string[];
}

export function ShortcutTooltip({
  label,
  shortcut,
  children,
  ...tooltipProps
}: ShortcutTooltipProps) {
  const content = (
    <div className="flex items-center gap-2">
      <span>{label}</span>
      <div className="flex items-center gap-0.5">
        {shortcut.map((key, i) => (
          <kbd
            key={i}
            className={cn(
              "px-1.5 py-0.5",
              "bg-[rgba(255,255,255,0.1)]",
              "border border-[rgba(255,255,255,0.1)]",
              "rounded",
              "text-xs font-mono text-[#A3A3A3]",
            )}
          >
            {key}
          </kbd>
        ))}
      </div>
    </div>
  );

  return (
    <Tooltip content={content} {...tooltipProps}>
      {children}
    </Tooltip>
  );
}
