import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export interface CardChipProps extends ComponentPropsWithoutRef<"span"> {
  tone?: "primary" | "secondary";
}

/** Quiet metadata that belongs inside a card, not an interactive filter. */
export function CardChip({
  tone = "secondary",
  className,
  children,
  ...props
}: CardChipProps) {
  return (
    <span
      data-slot="card-chip"
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-xs leading-5",
        tone === "primary" ? "text-foreground" : "text-foreground-secondary",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
