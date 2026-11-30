/**
 * Display — the editorial display-scale type primitive.
 *
 * The product's restrained authored headline voice. Inter
 * carries the shared display role.
 *
 * Reserve this for a page argument or editorial moment, never ordinary UI.
 */

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithRef, ElementType } from "react";

import { cn } from "@/lib/utils";

const displayVariants = cva(
  "text-balance font-display font-medium text-ink tracking-display",
  {
    variants: {
      size: {
        xl: "text-[length:var(--text-hero)] leading-tight",
        lg: "text-[length:inherit] leading-tight",
        md: "text-number leading-tight sm:text-page",
      },
    },
    defaultVariants: {
      size: "lg",
    },
  },
);

export interface DisplayProps
  extends
    Omit<ComponentPropsWithRef<"h2">, "color">,
    VariantProps<typeof displayVariants> {
  /** Semantic element — pick the heading level the document needs. */
  as?: Extract<ElementType, "h1" | "h2" | "h3" | "p">;
}

export function Display({
  as: Tag = "h2",
  size,
  className,
  ...props
}: DisplayProps) {
  return (
    <Tag
      data-slot="display"
      data-size={size ?? "lg"}
      className={cn(displayVariants({ size }), className)}
      {...props}
    />
  );
}
