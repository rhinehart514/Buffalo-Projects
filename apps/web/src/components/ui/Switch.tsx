"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

/**
 * Switch — pill toggle on the `h-9` control line, built on Base UI's Switch.
 *
 * On = clear-blue track (the `success` channel = Buffalo blue `#2196F3`, blue means
 * active/on); off = neutral track. The focus ring is the one blue ring,
 * driven by `focus-visible` so it survives without
 * per-control JS. Base UI provides keyboard + ARIA.
 *
 * It supports both controlled and uncontrolled state while retaining the
 * established `onChange(next)` callback used by Buffalo callers.
 */
interface SwitchProps extends Omit<
  ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>,
  "onChange" | "onCheckedChange" | "render"
> {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (next: boolean) => void;
  label: string;
}

export function Switch({
  checked,
  defaultChecked,
  onChange,
  label,
  className,
  disabled,
  ...props
}: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      defaultChecked={defaultChecked}
      onCheckedChange={(next) => onChange?.(next)}
      aria-label={label}
      disabled={disabled}
      data-slot="switch"
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border",
        "transition-[background-color,border-color,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
        "border-border bg-muted",
        "data-[checked]:border-[var(--bp-border-signal)] data-[checked]:bg-[var(--bp-signal-surface)] data-[checked]:shadow-[0_1px_2px_color-mix(in_srgb,var(--bp-signal-active)_18%,transparent)]",
        "outline-hidden focus-visible:ring-2 focus-visible:ring-ring/35",
        "focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none ml-px inline-block size-5 origin-center rounded-full bg-foreground shadow-sm",
          "transition-[transform,background-color,box-shadow] duration-[var(--bp-motion-state)] ease-[var(--bp-ease-settle)] motion-reduce:transition-none",
          "data-[checked]:translate-x-[20px] data-[checked]:bg-[var(--bp-signal-active)]",
        )}
      />
    </SwitchPrimitive.Root>
  );
}
