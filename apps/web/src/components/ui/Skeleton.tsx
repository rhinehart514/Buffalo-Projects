/**
 * Skeleton — a static placeholder shaped like the content it reserves.
 *
 * Loading is announced by the owning region. The placeholder itself is
 * decorative and deliberately still: no shimmer, pulse, or implied agent
 * activity.
 */

import type { ComponentPropsWithoutRef } from "react";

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
  text: "h-3 w-full rounded-[2px]",
  title: "h-6 w-2/3 rounded-[2px]",
  avatar: "size-10 rounded-full",
  card: "h-40 w-full rounded-control",
  row: "h-14 w-full rounded-[2px]",
  chip: "h-6 w-16 rounded-badge",
  button: "h-9 w-28 rounded-button",
  block: "h-24 w-full rounded-control",
};

export function Skeleton({
  variant = "text",
  className,
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      data-slot="skeleton"
      data-variant={variant}
      className={cn(
        "bg-[hsl(var(--skeleton-base))]",
        variantStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
