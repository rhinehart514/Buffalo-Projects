/**
 * Skeleton - deterministic loading placeholder.
 *
 * One sheen sweep, not a loop (PRIMITIVES §"Feedback & utility"): the sweep
 * marks a load resolving once, then rests. Static under
 * `prefers-reduced-motion` — a flat tinted block, no motion. Decorative by
 * default (`aria-hidden`); announce loading on the container.
 *
 * Tokens, not hex: the base/sheen tints come from `--skeleton-base` /
 * `--skeleton-sheen` (set per theme in globals.css). Timing comes from the
 * authored Settle scale (`DURATION.settle`).
 */

"use client";

import { m, useReducedMotion } from "framer-motion";
import type { ComponentPropsWithoutRef } from "react";

import { DURATION, EASE } from "@/lib/animations";
import { cn } from "@/lib/utils";

type SkeletonVariant =
  | "text"
  | "title"
  | "avatar"
  | "card"
  | "row"
  | "chip"
  | "button"
  | "block";

interface SkeletonProps extends ComponentPropsWithoutRef<"div"> {
  variant?: SkeletonVariant;
}

const variantStyles: Record<SkeletonVariant, string> = {
  text: "h-4 w-full rounded",
  title: "h-7 w-2/3 rounded",
  avatar: "size-10 rounded-full",
  card: "h-40 w-full rounded-card",
  row: "h-14 w-full rounded-card",
  chip: "h-6 w-16 rounded-full",
  button: "h-9 w-28 rounded-full",
  block: "h-24 w-full rounded-card",
};

export function Skeleton({
  variant = "text",
  className,
  ...props
}: SkeletonProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden bg-[hsl(var(--skeleton-base))]",
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      {/* Single sheen sweep — runs once, then rests. Omitted entirely under
          reduced motion so the placeholder is a flat, static block. */}
      {!prefersReduced && (
        <m.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-[hsl(var(--skeleton-sheen)/0.85)] to-transparent"
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ duration: DURATION.settle, ease: EASE.out }}
        />
      )}
    </div>
  );
}
