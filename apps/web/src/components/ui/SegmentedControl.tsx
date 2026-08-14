"use client";

import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";

import { cn } from "@/lib/utils";

export interface SegmentOption<Value extends string = string> {
  value: Value;
  label: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<
  Value extends string = string,
> extends Omit<
  ToggleGroup.Props<Value>,
  "value" | "defaultValue" | "onValueChange" | "multiple" | "children"
> {
  value: Value;
  onValueChange: (value: Value) => void;
  options: readonly SegmentOption<Value>[];
  size?: "sm" | "md";
}

export function SegmentedControl<Value extends string>({
  value,
  onValueChange,
  options,
  size = "md",
  className,
  ...props
}: SegmentedControlProps<Value>) {
  return (
    <ToggleGroup<Value>
      role="toolbar"
      value={[value]}
      onValueChange={(next) => {
        const selected = next[0];
        if (selected) {
          onValueChange(selected);
        }
      }}
      className={cn(
        "inline-flex max-w-full items-center overflow-x-auto rounded-button border border-border bg-background p-1",
        className,
      )}
      {...props}
    >
      {options.map((option) => (
        <Toggle<Value>
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          aria-label={option.label}
          className={cn(
            "focus-blue inline-flex shrink-0 items-center justify-center rounded-control px-3 font-medium",
            "text-foreground-secondary transition-[background-color,color,opacity] duration-150",
            "hover:text-foreground data-[pressed]:bg-foreground data-[pressed]:text-background",
            "disabled:pointer-events-none disabled:opacity-40 pointer-coarse:min-h-11",
            size === "sm" ? "h-7 text-xs" : "h-8 text-sm",
          )}
        >
          {option.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
