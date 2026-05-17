"use client";

import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

interface SwitchProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "onChange"
> {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}

export function Switch({
  checked,
  onChange,
  label,
  className,
  disabled,
  ...props
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        checked
          ? "border-primary/40 bg-primary"
          : "border-glass-border bg-glass-fill-elevated",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "pointer-events-none inline-block h-5 w-5 rounded-full bg-foreground shadow-sm transition-transform",
          checked
            ? "translate-x-[21px] translate-y-px"
            : "translate-x-px translate-y-px",
        )}
      />
    </button>
  );
}
