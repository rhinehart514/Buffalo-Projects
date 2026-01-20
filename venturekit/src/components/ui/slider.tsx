"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface SliderProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label?: string;
  helpText?: string;
  showValue?: boolean;
  formatValue?: (value: number) => string;
  onChange?: (value: number) => void;
}

const Slider = React.forwardRef<HTMLInputElement, SliderProps>(
  (
    {
      className,
      label,
      helpText,
      showValue = true,
      formatValue,
      min = 0,
      max = 100,
      step = 1,
      value,
      onChange,
      id,
      ...props
    },
    ref,
  ) => {
    const inputId = id || React.useId();
    const currentValue = Number(value) || Number(min);
    const percentage =
      ((currentValue - Number(min)) / (Number(max) - Number(min))) * 100;

    const displayValue = formatValue
      ? formatValue(currentValue)
      : currentValue.toString();

    return (
      <div className="w-full">
        {(label || showValue) && (
          <div className="flex items-center justify-between mb-2">
            {label && (
              <label
                htmlFor={inputId}
                className="block text-sm font-medium text-gray-700"
              >
                {label}
              </label>
            )}
            {showValue && (
              <span className="text-sm font-medium text-gray-900">
                {displayValue}
              </span>
            )}
          </div>
        )}
        <div className="relative">
          <input
            ref={ref}
            type="range"
            id={inputId}
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange?.(Number(e.target.value))}
            className={cn(
              "w-full h-2 rounded-full appearance-none cursor-pointer bg-gray-200",
              "[&::-webkit-slider-thumb]:appearance-none",
              "[&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4",
              "[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gray-900",
              "[&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:transition-transform",
              "[&::-webkit-slider-thumb]:hover:scale-110",
              "[&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4",
              "[&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-gray-900",
              "[&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:border-0",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              className,
            )}
            style={{
              background: `linear-gradient(to right, #111827 0%, #111827 ${percentage}%, #e5e7eb ${percentage}%, #e5e7eb 100%)`,
            }}
            {...props}
          />
        </div>
        {helpText && <p className="mt-1.5 text-xs text-gray-500">{helpText}</p>}
      </div>
    );
  },
);
Slider.displayName = "Slider";

export { Slider };
