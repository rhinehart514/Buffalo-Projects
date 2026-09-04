"use client";

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

interface SegmentedControlOption<Value extends string> {
  value: Value;
  label: string;
  disabled?: boolean;
}

interface SegmentedControlProps<Value extends string> {
  label: string;
  options: readonly SegmentedControlOption<Value>[];
  value: Value;
  onValueChange: (value: Value) => void;
  className?: string;
  itemClassName?: string;
}

/** An exclusive choice with native radio semantics and one sliding selection plane. */
export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onValueChange,
  className,
  itemClassName,
}: SegmentedControlProps<Value>) {
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const segmentCount = Math.max(1, options.length);
  const gridStyle: CSSProperties = {
    gridTemplateColumns: `repeat(${segmentCount}, minmax(0, 1fr))`,
  };
  const thumbStyle: CSSProperties = {
    width: `${100 / segmentCount}%`,
    transform: `translateX(${selectedIndex * 100}%)`,
  };

  return (
    <RadioGroupPrimitive
      aria-label={label}
      value={value}
      onValueChange={onValueChange}
      data-slot="segmented-control"
      className={cn(
        "relative isolate grid min-h-11 w-full overflow-hidden rounded-full border border-border bg-[var(--bp-field-secondary)] p-1 shadow-[inset_0_1px_2px_color-mix(in_srgb,var(--bp-text)_5%,transparent)]",
        className,
      )}
      style={gridStyle}
    >
      <span aria-hidden className="pointer-events-none absolute inset-1">
        <span
          data-slot="segmented-control-thumb"
          className="pointer-events-none absolute inset-y-0 left-0 z-0 rounded-full border border-border bg-[var(--bp-surface-raised)] shadow-[0_1px_3px_color-mix(in_srgb,var(--bp-text)_12%,transparent),inset_0_1px_var(--bp-surface-highlight)] transition-transform duration-[var(--bp-motion-state)] ease-[var(--bp-ease-out)] motion-reduce:transition-none"
          style={thumbStyle}
        />
      </span>
      {options.map((option) => (
        <RadioPrimitive.Root
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          data-slot="segmented-control-item"
          className={cn(
            "focus-blue relative z-[1] flex min-h-9 min-w-0 cursor-pointer items-center justify-center rounded-full px-2 text-center text-xs font-medium text-foreground-secondary transition-colors duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] hover:text-foreground data-[checked]:font-semibold data-[checked]:text-[var(--bp-signal-ink)] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 motion-reduce:transition-none pointer-coarse:min-h-11",
            itemClassName,
          )}
        >
          {option.label}
        </RadioPrimitive.Root>
      ))}
    </RadioGroupPrimitive>
  );
}

export type { SegmentedControlOption, SegmentedControlProps };
