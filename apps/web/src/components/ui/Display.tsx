/**
 * Display — the editorial display-scale type primitive.
 *
 * The product's restrained authored headline voice. The display face falls
 * back to Geist when a route has not loaded Clash Display.
 *
 * Reserve this for a page argument or editorial moment, never ordinary UI.
 */

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ElementType } from "react";

import { cn } from "@/lib/utils";

export const displayVariants = cva(
  "text-balance [font-family:var(--bp-type-display,var(--font-geist-sans))] font-semibold text-foreground tracking-[-0.025em]",
  {
    variants: {
      size: {
        // Hero thesis — the one true display line on a page.
        xl: "text-[40px] leading-[1.0] sm:text-[58px] lg:text-[72px]",
        // Section headline.
        lg: "text-[32px] leading-[1.04] sm:text-[44px]",
        // Sub-section / band headline.
        md: "text-[26px] leading-[1.08] sm:text-[34px]",
      },
    },
    defaultVariants: {
      size: "lg",
    },
  },
);

export interface DisplayProps
  extends
    Omit<ComponentPropsWithoutRef<"h2">, "color">,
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
