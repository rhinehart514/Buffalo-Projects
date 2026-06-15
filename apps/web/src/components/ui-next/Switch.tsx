"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

/**
 * Switch — pill toggle on the `h-9` control line, built on Base UI's Switch.
 *
 * On = blue track (the `success` channel = brand blue `#2F73F0`, blue means
 * active/on); off = neutral track. The focus ring is the one blue ring
 * (§1 of PRIMITIVES.md), driven by `focus-visible` so it survives without
 * per-control JS. Base UI provides keyboard + ARIA.
 *
 * The public API is preserved exactly so every consumer compiles unchanged:
 * `checked` (controlled), `onChange(next: boolean)`, `label`, `disabled`.
 */
interface SwitchProps extends Omit<
  ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>,
  "onChange" | "onCheckedChange" | "render"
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
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={(next) => onChange(next)}
      aria-label={label}
      disabled={disabled}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border",
        "transition-[background-color,border-color] duration-150",
        "border-border bg-muted",
        "data-[checked]:border-success data-[checked]:bg-success",
        "outline-hidden focus-visible:ring-2 focus-visible:ring-success/35",
        "focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none ml-px inline-block size-5 rounded-full bg-foreground shadow-sm",
          "transition-[transform,background-color] duration-150",
          "data-[checked]:translate-x-[20px] data-[checked]:bg-background",
        )}
      />
    </SwitchPrimitive.Root>
  );
}
