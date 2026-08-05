"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { Check, Minus } from "lucide-react";
import { useId } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface CheckboxProps extends Omit<
  ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>,
  "children"
> {
  label?: ReactNode;
  description?: ReactNode;
  error?: string;
  className?: string;
  controlClassName?: string;
}

/**
 * Checkbox owns the hidden native input, visible control, label, supporting
 * text, focus, disabled, mixed, and error states as one accessible field.
 */
export function Checkbox({
  label,
  description,
  error,
  className,
  controlClassName,
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;
  const labelId = `${checkboxId}-label`;
  const control = (
    <CheckboxPrimitive.Root
      id={checkboxId}
      data-slot="checkbox"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy ?? (label ? labelId : undefined)}
      aria-invalid={error ? true : undefined}
      className={cn(
        "peer mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input bg-background text-primary-foreground",
        "transition-[background-color,border-color,color] duration-150",
        "hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "data-[checked]:border-primary data-[checked]:bg-primary data-[indeterminate]:border-primary data-[indeterminate]:bg-primary",
        "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        error && "border-destructive focus-visible:ring-destructive",
        controlClassName,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center">
        {props.indeterminate ? (
          <Minus aria-hidden className="size-3" strokeWidth={3} />
        ) : (
          <Check aria-hidden className="size-3" strokeWidth={3} />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );

  if (!label && !description && !error) {
    return control;
  }

  return (
    <label
      htmlFor={checkboxId}
      className={cn(
        "flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed",
        props.disabled && "cursor-not-allowed opacity-70",
        className,
      )}
    >
      {control}
      <span className="min-w-0">
        {label ? (
          <span id={labelId} className="block text-foreground">
            {label}
          </span>
        ) : null}
        {description ? (
          <span className="mt-0.5 block text-xs text-foreground-secondary">
            {description}
          </span>
        ) : null}
        {error ? (
          <span className="mt-1 block text-xs text-destructive">{error}</span>
        ) : null}
      </span>
    </label>
  );
}
