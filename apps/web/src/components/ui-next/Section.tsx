/**
 * Section — a page-level band (a vertical rhythm + reading-width wrapper).
 *
 * This is a LAYOUT band, intentionally distinct from `RowGroup` (a collapsible
 * list group): Section owns page rhythm and the reading column; RowGroup owns
 * a stack of Rows. No borders, no surface — bands separate by whitespace.
 */

import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

interface SectionProps extends Omit<
  ComponentPropsWithoutRef<"section">,
  "children"
> {
  children: ReactNode;
  className?: string;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl";
  padding?: "none" | "sm" | "md" | "lg";
}

const maxWidthMap: Record<NonNullable<SectionProps["maxWidth"]>, string> = {
  sm: "max-w-lg",
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-5xl",
  "2xl": "max-w-6xl",
};

const paddingMap: Record<NonNullable<SectionProps["padding"]>, string> = {
  none: "",
  sm: "py-8 md:py-12",
  md: "py-12 md:py-16",
  lg: "py-16 md:py-24",
};

export function Section({
  children,
  className,
  maxWidth = "2xl",
  padding = "md",
  ...props
}: SectionProps) {
  return (
    <section
      className={cn(
        "mx-auto w-full px-6 md:px-8",
        maxWidthMap[maxWidth],
        paddingMap[padding],
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}
