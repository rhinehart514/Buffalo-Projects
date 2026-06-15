/**
 * Display — the editorial display-scale type primitive.
 *
 * The product's headline voice. Geist Sans pushed to true hero/display scale
 * with tight leading and balanced line breaks — the register that carries the
 * page's argument, distinct from interface text (`Surface`/body) and machine
 * data (mono). Reserve for true hero/section headlines; never for ordinary UI.
 *
 * Discipline (DESIGN.md): one face (Geist), no negative letter spacing, no new
 * viewport-scaling sizes for ordinary text — these fixed responsive steps are
 * the sanctioned display scale. Weight stays semibold; color is foreground.
 */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ElementType } from "react";

import { cn } from "@/lib/utils";

export const displayVariants = cva(
  // Balanced breaks, tight leading, no negative tracking — large Geist reads
  // as a statement, not a logo.
  "font-semibold text-foreground tracking-normal text-balance",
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
      className={cn(displayVariants({ size }), className)}
      {...props}
    />
  );
}
