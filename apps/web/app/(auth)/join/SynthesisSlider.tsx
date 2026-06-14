"use client";

// A hairline-track register slider for Beat 2. Colocated in the join folder
// (the shared ui-next system has no Slider, and the boundary forbids editing
// the barrel). Thumb + fill are blue = a LIVE selection (rationed truth: this
// is the builder actively choosing where they're at), never a progress bar.

import { useId } from "react";

import { cn } from "@/lib/utils";

export function SynthesisSlider({
  value,
  onChange,
  minLabel,
  maxLabel,
  disabled,
  className,
  "aria-label": ariaLabel,
}: {
  /** 0..1 register. */
  value: number;
  onChange: (next: number) => void;
  minLabel: string;
  maxLabel: string;
  disabled?: boolean;
  className?: string;
  "aria-label": string;
}) {
  const id = useId();
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="relative h-6">
        {/* Hairline track */}
        <div className="absolute top-1/2 h-px w-full -translate-y-1/2 bg-border" />
        {/* Blue fill — live selection */}
        <div
          className="absolute top-1/2 h-px -translate-y-1/2 bg-success transition-[width] duration-150 ease-out"
          style={{ width: `${pct}%` }}
        />
        {/* Blue thumb */}
        <div
          aria-hidden="true"
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-success shadow-[0_0_0_4px_hsl(var(--success)/0.16)] transition-[left] duration-150 ease-out"
          style={{ left: `${pct}%` }}
        />
        {/* The real range input sits transparently on top for native a11y. */}
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          step={1}
          value={pct}
          disabled={disabled}
          aria-label={ariaLabel}
          onChange={(e) => onChange(Number(e.target.value) / 100)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
      </div>
      <div className="flex items-center justify-between text-[12px] text-foreground-tertiary">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}
