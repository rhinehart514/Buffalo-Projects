/**
 * Skeleton - Reusable loading placeholder
 * Uses semantic glass tokens from the Buffalo design system
 */

import { cn } from "@/lib/utils";

type SkeletonVariant = "text" | "avatar" | "card" | "row";

interface SkeletonProps {
  variant?: SkeletonVariant;
  className?: string;
}

const variantStyles: Record<SkeletonVariant, string> = {
  text: "h-4 w-full rounded",
  avatar: "h-10 w-10 rounded-full",
  card: "h-40 w-full rounded-2xl",
  row: "h-14 w-full rounded-xl",
};

export function Skeleton({ variant = "text", className }: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse bg-glass-fill",
        variantStyles[variant],
        className,
      )}
    />
  );
}
