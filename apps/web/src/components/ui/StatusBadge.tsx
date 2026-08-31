/**
 * StatusBadge - status indicators for proof, workflow, and system state.
 */

"use client";

import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export type TelemetryTone =
  | "live"
  | "done"
  | "building"
  | "queued"
  | "failed"
  | "idle";

interface StatusDotProps extends ComponentPropsWithoutRef<"span"> {
  status: TelemetryTone;
  size?: "sm" | "md" | "lg";
}

const DOT_COLORS: Record<TelemetryTone, string> = {
  live: "bg-success",
  done: "bg-success",
  building: "bg-warning",
  queued: "bg-foreground/35",
  failed: "bg-destructive",
  idle: "bg-foreground-secondary",
};

const DOT_SIZES = {
  sm: "size-2",
  md: "size-2.5",
  lg: "size-3",
};

export function StatusDot({
  status,
  size = "md",
  className,
  ...props
}: StatusDotProps) {
  return (
    <span
      className={cn(
        "relative inline-block rounded-full",
        DOT_COLORS[status],
        DOT_SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

const GLYPH_COLORS: Record<TelemetryTone, string> = {
  live: "text-success",
  done: "text-success",
  building: "text-warning",
  queued: "text-foreground-secondary",
  failed: "text-destructive",
  idle: "text-foreground-tertiary",
};

const GLYPH_SIZES = { sm: "size-3", md: "size-3.5", lg: "size-4" };

/** A static status shape that remains legible without color. */
export function StatusGlyph({
  status,
  size = "md",
  className,
  ...props
}: StatusDotProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        GLYPH_COLORS[status],
        GLYPH_SIZES[size],
        className,
      )}
      {...props}
    >
      <svg viewBox="0 0 14 14" fill="none" className="size-full">
        {status === "live" && (
          <>
            <circle
              cx="7"
              cy="7"
              r="6"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.3"
            />
            <circle cx="7" cy="7" r="3.25" fill="currentColor" />
          </>
        )}
        {status === "done" && (
          <>
            <circle
              cx="7"
              cy="7"
              r="5.5"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M4.6 7.15 6.1 8.65 9.4 5.2"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {status === "building" && (
          <>
            <circle
              cx="7"
              cy="7"
              r="5.5"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path d="M7 7 V1.5 A5.5 5.5 0 0 1 7 12.5 Z" fill="currentColor" />
          </>
        )}
        {status === "failed" && (
          <>
            <circle
              cx="7"
              cy="7"
              r="5.5"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M5 5 L9 9 M9 5 L5 9"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        )}
        {status === "queued" && (
          <circle
            cx="7"
            cy="7"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeDasharray="2 2.2"
          />
        )}
        {status === "idle" && (
          <circle
            cx="7"
            cy="7"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.4"
            opacity="0.55"
          />
        )}
      </svg>
    </span>
  );
}
