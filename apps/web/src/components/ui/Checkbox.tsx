"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { useId } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Check, Minus } from "@/icons";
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
  "aria-describedby": ariaDescribedBy,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;
  const labelId = `${checkboxId}-label`;
  const descriptionId = `${checkboxId}-description`;
  const errorId = `${checkboxId}-error`;
  const describedBy =
    ariaDescribedBy ??
    ([description ? descriptionId : null, error ? errorId : null]
      .filter(Boolean)
      .join(" ") ||
      undefined);
  const control = (
    <CheckboxPrimitive.Root
      id={checkboxId}
      data-slot="checkbox"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy ?? (label ? labelId : undefined)}
      aria-describedby={describedBy}
      aria-invalid={error ? true : undefined}
      className={cn("ui-checkbox", error && "ui-invalid", controlClassName)}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="flex items-center justify-center"
      >
        {props.indeterminate ? (
          <Minus aria-hidden className="size-4" strokeWidth={3} />
        ) : (
          <Check aria-hidden className="size-4" strokeWidth={3} />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );

  if (!label && !description && !error) {
    return control;
  }

  return (
    <label
      data-slot="checkbox-field"
      htmlFor={checkboxId}
      className={cn(
        "flex min-h-11 cursor-pointer items-start gap-4 text-sm leading-relaxed",
        props.disabled && "cursor-not-allowed opacity-70",
        className,
      )}
    >
      {control}
      <span data-slot="checkbox-copy" className="min-w-0">
        {label ? (
          <span
            id={labelId}
            data-slot="checkbox-label"
            className="block text-foreground"
          >
            {label}
          </span>
        ) : null}
        {description ? (
          <span
            id={descriptionId}
            data-slot="checkbox-description"
            className="mt-0 block text-xs text-foreground-secondary"
          >
            {description}
          </span>
        ) : null}
        {error ? (
          <span
            id={errorId}
            data-slot="checkbox-error"
            className="mt-2 block text-xs text-destructive"
          >
            {error}
          </span>
        ) : null}
      </span>
    </label>
  );
}
