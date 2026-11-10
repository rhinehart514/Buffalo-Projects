/**
 * Skeleton — a static placeholder shaped like the content it reserves.
 *
 * Loading is announced by the owning region. The placeholder itself is
 * decorative and deliberately still: no shimmer, pulse, or implied agent
 * activity.
 */

import type { ComponentPropsWithRef } from "react";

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

interface SkeletonProps extends ComponentPropsWithRef<"div"> {
  variant?: SkeletonVariant;
}

const variantStyles: Record<SkeletonVariant, string> = {
  text: "h-3 w-full rounded-control",
  title: "h-6 w-2/3 rounded-control",
  avatar: "size-10 rounded-control",
  card: "h-40 w-full rounded-control",
  row: "h-14 w-full rounded-control",
  chip: "h-[var(--bp-control-height-sm)] w-16 rounded-control",
  button: "h-[var(--bp-control-height)] w-28 rounded-control",
  block: "h-24 w-full rounded-control",
};

export function Skeleton({
  variant = "text",
  className,
  ...props
}: SkeletonProps) {
  return (
    <div
      {...props}
      aria-hidden="true"
      data-slot="skeleton"
      data-variant={variant}
      className={cn("bg-skeleton", variantStyles[variant], className)}
    />
  );
}
