"use client";

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import {
  animate,
  m,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useEffect } from "react";

import { cn } from "@/lib/utils";

// Adapted from 21st.dev/ddoemonn/segmented-control (23552).
// Retain the sliding ink mask; Base UI owns selection, focus and keyboard input.
const cellSpring = {
  type: "spring",
  stiffness: 520,
  damping: 34,
  mass: 0.45,
} as const;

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
  const position = useMotionValue(index);
  const thumbX = useTransform(position, (next) => `${next * 100}%`);
  const maskX = useTransform(position, (next) => `${next * -100}%`);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (reducedMotion) {
      position.set(index);
      return;
    }
    const controls = animate(position, index, cellSpring);
    return () => controls.stop();
  }, [index, position, reducedMotion]);
  return (
    <RadioGroupPrimitive
      aria-label={label}
      value={value}
      onValueChange={onValueChange}
      data-slot="segmented-control"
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
        <m.div
          aria-hidden
          data-slot="segmented-control-thumb"
          className="ui-segment-thumb"
          style={{ width: `${100 / count}%`, x: thumbX }}
          initial={false}
        >
          <m.div
            className="ui-segment-mask"
            style={{ x: maskX }}
            initial={false}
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
          </m.div>
        </m.div>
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
