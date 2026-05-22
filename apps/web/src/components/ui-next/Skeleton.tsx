/**
 * Skeleton - Reusable loading placeholder
 * Sheen-sweep animation, content-shaped variants, neutral theme tokens.
 * Decorative by default (aria-hidden) — announce loading on the container.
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
  return (
    <div
      aria-hidden="true"
      className={cn("skeleton", variantStyles[variant], className)}
      {...props}
    />
  );
}
