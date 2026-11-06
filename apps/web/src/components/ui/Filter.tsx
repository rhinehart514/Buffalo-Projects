// FilterToggleGroup owns wrapped, single-value grouping; ToggleGroup keeps its bordered single/multiple layout.
"use client";

import {
  ToggleGroup as ToggleGroupPrimitive,
  type ToggleGroupProps as BaseToggleGroupProps,
} from "@base-ui/react/toggle-group";

import { cn } from "@/lib/utils";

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
