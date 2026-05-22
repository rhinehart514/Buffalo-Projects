/**
 * Skeleton - Reusable loading placeholder
 * Uses neutral theme tokens from the Buffalo design system.
 */

import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

type SkeletonVariant = "text" | "avatar" | "card" | "row";

interface SkeletonProps extends ComponentPropsWithoutRef<"div"> {
  variant?: SkeletonVariant;
}

const variantStyles: Record<SkeletonVariant, string> = {
  text: "h-4 w-full rounded",
  avatar: "size-10 rounded-full",
  card: "h-40 w-full rounded-card",
  row: "h-14 w-full rounded-card",
};

export function Skeleton({
  variant = "text",
  className,
  ...props
}: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse bg-muted/45",
        variantStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
