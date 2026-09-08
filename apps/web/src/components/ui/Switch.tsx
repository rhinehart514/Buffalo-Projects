"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

/**
 * Switch — pill toggle on the `h-9` control line, built on Base UI's Switch.
 *
 * On = clear-blue track (the `success` channel; blue means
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
      className={cn("ui-switch", className)}
      {...props}
    >
      <SwitchPrimitive.Thumb className={cn("ui-switch-thumb")} />
    </SwitchPrimitive.Root>
  );
}
