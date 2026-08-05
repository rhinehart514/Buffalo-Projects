"use client";

/**
 * AddNextSlot — the dashed "add the next" affordance.
 *
 * Sits directly below the featured project when it's the only one, so a single
 * record reads as a GROWING collection — one alive object plus a clearly-marked
 * next slot — rather than a finished page with dead space beneath it. A calm
 * dashed ghost slot, never a loud CTA (the loud action is the record itself).
 */

import { Plus } from "lucide-react";

import { cn } from "@/lib/utils";

interface AddNextSlotProps {
  label?: string;
  onClick: () => void;
  className?: string;
}

export function AddNextSlot({
  label = "Add the next project",
  onClick,
  className,
}: AddNextSlotProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-center gap-2 rounded-card border border-dashed border-border bg-transparent px-4 py-5 text-[13px] font-medium text-foreground-secondary transition-colors hover:border-border-hover hover:bg-muted/30 hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45",
        className,
      )}
    >
      <Plus size={15} strokeWidth={1.8} aria-hidden />
      {label}
    </button>
  );
}
