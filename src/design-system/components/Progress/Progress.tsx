"use client";

/**
 * Design System v2 - Progress Components
 * "Effortless Premium" - Progress that feels satisfying
 *
 * For loading bars, completion indicators, and step progress.
 * Smooth animations with spring physics.
 */

import React from "react";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROGRESS BAR
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type ProgressVariant = "default" | "success" | "warning" | "danger";
export type ProgressSize = "sm" | "md" | "lg";

export interface ProgressBarProps {
  /** Progress value (0-100) */
  value: number;
  /** Maximum value (default 100) */
  max?: number;
  /** Visual variant */
  variant?: ProgressVariant;
  /** Size */
  size?: ProgressSize;
  /** Show value label */
  showValue?: boolean;
  /** Custom value formatter */
  formatValue?: (value: number, max: number) => string;
  /** Animated transition */
  animate?: boolean;
  /** Indeterminate loading state */
  indeterminate?: boolean;
  /** Custom className */
  className?: string;
  /** Accessibility label */
  "aria-label"?: string;
}

const variantColors: Record<ProgressVariant, string> = {
  default: "bg-[#0070F3]",
  success: "bg-[#10B981]",
  warning: "bg-[#F59E0B]",
  danger: "bg-[#EF4444]",
};

const sizeStyles: Record<ProgressSize, { bar: string; text: string }> = {
  sm: { bar: "h-1", text: "text-xs" },
  md: { bar: "h-2", text: "text-sm" },
  lg: { bar: "h-3", text: "text-sm" },
};

export function ProgressBar({
  value,
  max = 100,
  variant = "default",
  size = "md",
  showValue = false,
  formatValue = (v, m) => `${Math.round((v / m) * 100)}%`,
  animate = true,
  indeterminate = false,
  className,
  "aria-label": ariaLabel,
}: ProgressBarProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);
  const styles = sizeStyles[size];

  return (
    <div className={cn("w-full", className)}>
      {/* Label */}
      {showValue && !indeterminate && (
        <div className={cn("mb-1 text-right", styles.text, "text-[#A3A3A3]")}>
          {formatValue(value, max)}
        </div>
      )}

      {/* Track */}
      <div
        className={cn(
          "w-full rounded-full overflow-hidden",
          "bg-[rgba(255,255,255,0.06)]",
          styles.bar,
        )}
        role="progressbar"
        aria-valuenow={indeterminate ? undefined : value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={ariaLabel}
      >
        {/* Fill */}
        {indeterminate ? (
          <motion.div
            className={cn("h-full w-1/3 rounded-full", variantColors[variant])}
            animate={{
              x: ["-100%", "400%"],
            }}
            transition={{
              repeat: Infinity,
              duration: 1.5,
              ease: "easeInOut",
            }}
          />
        ) : (
          <motion.div
            className={cn("h-full rounded-full", variantColors[variant])}
            initial={animate ? { width: 0 } : false}
            animate={{ width: `${percentage}%` }}
            transition={
              animate
                ? {
                    type: "spring",
                    stiffness: 100,
                    damping: 15,
                  }
                : { duration: 0 }
            }
          />
        )}
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CIRCULAR PROGRESS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface CircularProgressProps {
  /** Progress value (0-100) */
  value: number;
  /** Maximum value (default 100) */
  max?: number;
  /** Size in pixels */
  size?: number;
  /** Stroke width */
  strokeWidth?: number;
  /** Visual variant */
  variant?: ProgressVariant;
  /** Show value in center */
  showValue?: boolean;
  /** Custom value formatter */
  formatValue?: (value: number, max: number) => string;
  /** Animated transition */
  animate?: boolean;
  /** Indeterminate loading state */
  indeterminate?: boolean;
  /** Custom className */
  className?: string;
  /** Children to render in center */
  children?: React.ReactNode;
}

export function CircularProgress({
  value,
  max = 100,
  size = 64,
  strokeWidth = 4,
  variant = "default",
  showValue = false,
  formatValue = (v, m) => `${Math.round((v / m) * 100)}%`,
  animate = true,
  indeterminate = false,
  className,
  children,
}: CircularProgressProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (percentage / 100) * circumference;

  // Get color from variant
  const colorMap: Record<ProgressVariant, string> = {
    default: "#0070F3",
    success: "#10B981",
    warning: "#F59E0B",
    danger: "#EF4444",
  };
  const color = colorMap[variant];

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        className={cn(indeterminate && "animate-spin")}
        style={{ transform: "rotate(-90deg)" }}
      >
        {/* Background Circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={strokeWidth}
        />

        {/* Progress Circle */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={animate ? { strokeDashoffset: circumference } : false}
          animate={{
            strokeDashoffset: indeterminate ? circumference * 0.75 : offset,
          }}
          transition={
            animate
              ? {
                  type: "spring",
                  stiffness: 100,
                  damping: 15,
                }
              : { duration: 0 }
          }
        />
      </svg>

      {/* Center Content */}
      {(showValue || children) && (
        <div className="absolute inset-0 flex items-center justify-center">
          {children || (
            <span className="text-sm font-medium text-white">
              {formatValue(value, max)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STEP PROGRESS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface Step {
  id: string;
  label: string;
  description?: string;
}

export interface StepProgressProps {
  /** Steps definition */
  steps: Step[];
  /** Current step index (0-based) */
  currentStep: number;
  /** Clickable steps */
  onStepClick?: (stepIndex: number) => void;
  /** Orientation */
  orientation?: "horizontal" | "vertical";
  /** Custom className */
  className?: string;
}

export function StepProgress({
  steps,
  currentStep,
  onStepClick,
  orientation = "horizontal",
  className,
}: StepProgressProps) {
  const isHorizontal = orientation === "horizontal";

  return (
    <div
      className={cn(
        "flex",
        isHorizontal ? "flex-row items-start" : "flex-col",
        className,
      )}
    >
      {steps.map((step, index) => {
        const isCompleted = index < currentStep;
        const isCurrent = index === currentStep;
        const isClickable = onStepClick && index <= currentStep;

        return (
          <div
            key={step.id}
            className={cn(
              "flex",
              isHorizontal
                ? "flex-1 flex-col items-center"
                : "flex-row items-start gap-4",
            )}
          >
            {/* Step Indicator */}
            <div
              className={cn(
                "flex items-center",
                isHorizontal ? "w-full" : "flex-col",
              )}
            >
              {/* Line Before (not on first) */}
              {index > 0 && (
                <div
                  className={cn(
                    isHorizontal ? "flex-1 h-0.5" : "w-0.5 h-8",
                    isCompleted
                      ? "bg-[#0070F3]"
                      : "bg-[rgba(255,255,255,0.1)]",
                  )}
                />
              )}

              {/* Circle */}
              <motion.button
                type="button"
                onClick={isClickable ? () => onStepClick(index) : undefined}
                disabled={!isClickable}
                className={cn(
                  "relative flex items-center justify-center",
                  "w-8 h-8 rounded-full",
                  "font-medium text-sm",
                  "transition-colors duration-200",
                  isClickable && "cursor-pointer",
                  isCompleted && "bg-[#0070F3] text-white",
                  isCurrent && "bg-[#0070F3] text-white ring-4 ring-[#0070F3]/20",
                  !isCompleted &&
                    !isCurrent &&
                    "bg-[rgba(255,255,255,0.06)] text-[#525252]",
                )}
                whileHover={isClickable ? { scale: 1.05 } : undefined}
                whileTap={isClickable ? { scale: 0.95 } : undefined}
              >
                {isCompleted ? (
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                ) : (
                  index + 1
                )}
              </motion.button>

              {/* Line After (not on last) */}
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    isHorizontal ? "flex-1 h-0.5" : "w-0.5 h-8",
                    isCompleted
                      ? "bg-[#0070F3]"
                      : "bg-[rgba(255,255,255,0.1)]",
                  )}
                />
              )}
            </div>

            {/* Label */}
            <div
              className={cn(
                isHorizontal ? "mt-2 text-center" : "flex-1 pb-8",
              )}
            >
              <div
                className={cn(
                  "text-sm font-medium",
                  isCurrent || isCompleted ? "text-white" : "text-[#525252]",
                )}
              >
                {step.label}
              </div>
              {step.description && (
                <div className="text-xs text-[#525252] mt-0.5">
                  {step.description}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROGRESS RING (Compact circular for inline use)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface ProgressRingProps {
  /** Progress value (0-100) */
  value: number;
  /** Size variant */
  size?: "sm" | "md" | "lg";
  /** Visual variant */
  variant?: ProgressVariant;
  /** Custom className */
  className?: string;
}

const ringSizes = {
  sm: { size: 16, stroke: 2 },
  md: { size: 24, stroke: 3 },
  lg: { size: 32, stroke: 4 },
};

export function ProgressRing({
  value,
  size = "md",
  variant = "default",
  className,
}: ProgressRingProps) {
  const { size: pxSize, stroke } = ringSizes[size];

  return (
    <CircularProgress
      value={value}
      size={pxSize}
      strokeWidth={stroke}
      variant={variant}
      animate={true}
      showValue={false}
      className={className}
    />
  );
}
