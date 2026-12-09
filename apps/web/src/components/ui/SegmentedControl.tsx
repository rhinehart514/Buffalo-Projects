"use client";

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";

// Adapted from 21st.dev/ddoemonn/segmented-control (23552).
// Retain the sliding ink mask; Base UI owns selection, focus and keyboard input.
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

export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onValueChange,
  className,
  itemClassName,
}: SegmentedControlProps<Value>) {
  const count = Math.max(1, options.length);
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const template = `repeat(${count}, minmax(0, 1fr))`;
  const [pointerMotion, setPointerMotion] = useState(false);
  // Base UI checks an arrow-focused radio only when its "touched" state has
  // re-rendered before the focus moves, which a busy page can lose: focus
  // lands on the next option and it stays unchecked. A ref has no render to
  // wait for, so the arrow that moved focus also selects.
  const arrowPressed = useRef(false);
  const selectedByArrow = useRef<Value | null>(null);
  const change = (next: Value) => {
    if (next === selectedByArrow.current) {
      return;
    }
    onValueChange(next);
  };
  return (
    <RadioGroupPrimitive
      aria-label={label}
      value={value}
      onValueChange={change}
      data-slot="segmented-control"
      data-pointer-motion={pointerMotion || undefined}
      onPointerDownCapture={() => {
        arrowPressed.current = false;
        selectedByArrow.current = null;
        setPointerMotion(true);
      }}
      onKeyDownCapture={(event) => {
        arrowPressed.current = event.key.startsWith("Arrow");
        selectedByArrow.current = null;
        setPointerMotion(false);
      }}
      className={cn("ui-segment", className)}
    >
      <div
        className="ui-segment-grid"
        style={{ gridTemplateColumns: template, minWidth: `${count * 64}px` }}
      >
        {options.map((option) => (
          <span
            key={option.value}
            aria-hidden
            className={cn("ui-segment-label", option.disabled && "ui-disabled")}
          >
            {option.label}
          </span>
        ))}
        <div
          aria-hidden
          data-slot="segmented-control-thumb"
          className="ui-segment-thumb"
          style={{
            width: `${100 / count}%`,
            transform: `translateX(${index * 100}%)`,
          }}
        >
          <div
            className="ui-segment-mask"
            style={{ transform: `translateX(${index * -100}%)` }}
          >
            <div
              className="ui-segment-ink"
              style={{
                width: `${count * 100}%`,
                gridTemplateColumns: template,
              }}
            >
              {options.map((option) => (
                <span key={option.value} className="ui-segment-label">
                  {option.label}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div
          className="ui-segment-controls"
          style={{ gridTemplateColumns: template }}
        >
          {options.map((option) => (
            <RadioPrimitive.Root
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              data-slot="segmented-control-item"
              onFocus={() => {
                if (!arrowPressed.current || option.disabled) {
                  return;
                }
                arrowPressed.current = false;
                if (option.value !== value) {
                  selectedByArrow.current = option.value;
                  onValueChange(option.value);
                }
              }}
              className={cn("ui-segment-control", itemClassName)}
            >
              <span className="sr-only">{option.label}</span>
            </RadioPrimitive.Root>
          ))}
        </div>
      </div>
    </RadioGroupPrimitive>
  );
}
export type { SegmentedControlOption, SegmentedControlProps };
