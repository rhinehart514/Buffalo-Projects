"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import {
  ToggleGroup as ToggleGroupPrimitive,
  type ToggleGroupProps as BaseToggleGroupProps,
} from "@base-ui/react/toggle-group";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

const filterToggleVariants = cva("ui-selection h-auto p-6", {
  variants: { size: { sm: "ui-size-sm", md: "ui-size-md text-sm" } },
  defaultVariants: { size: "md" },
});

export interface FilterToggleProps
  extends
    Omit<ComponentProps<typeof TogglePrimitive>, "className">,
    VariantProps<typeof filterToggleVariants> {
  className?: string;
}

export type FilterToggleGroupProps<Value extends string> = Omit<
  BaseToggleGroupProps<Value>,
  "defaultValue" | "multiple" | "onValueChange" | "value"
> & {
  value?: Value;
  defaultValue?: Value;
  onValueChange?: (value: Value) => void;
};

/** A mutually exclusive set of filters with roving keyboard focus. */
export function FilterToggleGroup<Value extends string>({
  value,
  defaultValue,
  onValueChange,
  className,
  children,
  ...props
}: FilterToggleGroupProps<Value>) {
  return (
    <ToggleGroupPrimitive
      data-slot="filter-toggle-group"
      multiple={false}
      value={value === undefined ? undefined : [value]}
      defaultValue={defaultValue === undefined ? undefined : [defaultValue]}
      onValueChange={(nextValue) => {
        const next = nextValue[0];
        if (next !== undefined) {
          onValueChange?.(next);
        }
      }}
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive>
  );
}

/** An explicit on/off filter control backed by Base UI Toggle. */
export function FilterToggle({
  size = "md",
  type = "button",
  className,
  children,
  ...props
}: FilterToggleProps) {
  return (
    <TogglePrimitive
      data-slot="filter-toggle"
      type={type}
      className={cn(filterToggleVariants({ size }), className)}
      {...props}
    >
      {children}
    </TogglePrimitive>
  );
}

export { filterToggleVariants };
