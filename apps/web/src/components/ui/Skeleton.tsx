/**
 * Skeleton — a placeholder shaped like the content it reserves, filled with
 * the brand's halftone dots. While it is on screen something is loading, so
 * a darker band of dots sweeps across it at `--duration-ambient`; it is gone
 * the moment the content lands, so nothing loops on a settled page. Under
 * reduced motion the dots stand still. Styles: `[data-slot="skeleton"]` in
 * component-foundation.css. Loading is announced by the owning region.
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
  chip: "h-[var(--size-control)] w-16 rounded-control",
  button: "h-[var(--size-control)] w-28 rounded-control",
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
      className={cn("bg-hover", variantStyles[variant], className)}
    />
  );
}
