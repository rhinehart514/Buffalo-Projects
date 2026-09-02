"use client";

import { forwardRef, useId } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { FieldMessage, fieldBase, fieldError, fieldLabel } from "./fieldShared";

import { cn } from "@/lib/utils";

export interface InputProps extends ComponentPropsWithoutRef<"input"> {
  label?: string;
  helperText?: string;
  error?: string;
  invalid?: boolean;
  containerClassName?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helperText,
      error,
      invalid,
      containerClassName,
      leftIcon,
      rightIcon,
      className,
      id,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);
    const descriptionId = `${inputId}-description`;
    const hasMessage = Boolean(error || helperText);
    const describedBy =
      [ariaDescribedBy, hasMessage ? descriptionId : null]
        .filter(Boolean)
        .join(" ") || undefined;

    return (
      <div className={cn("w-full", containerClassName)}>
        {label ? (
          <label
            data-slot="field-label"
            htmlFor={inputId}
            className={fieldLabel}
          >
            {label}
          </label>
        ) : null}

        <div className="relative">
          <input
            {...props}
            ref={ref}
            id={inputId}
            data-slot="input"
            aria-invalid={hasError ? true : ariaInvalid}
            aria-describedby={describedBy}
            className={cn(
              "peer h-11 px-4 py-0 sm:h-9 pointer-coarse:h-11",
              fieldBase,
              hasError && fieldError,
              leftIcon && "pl-10",
              rightIcon && "pr-10",
              className,
            )}
          />

          {leftIcon ? (
            <div
              aria-hidden="true"
              data-slot="input-icon"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-secondary transition-colors duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] peer-focus:text-foreground/80 motion-reduce:transition-none"
            >
              {leftIcon}
            </div>
          ) : null}
          {rightIcon ? (
            <div
              aria-hidden="true"
              data-slot="input-icon"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-foreground-secondary transition-colors duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] peer-focus:text-foreground/80 motion-reduce:transition-none"
            >
              {rightIcon}
            </div>
          ) : null}
        </div>

        <FieldMessage
          id={descriptionId}
          error={error}
          helperText={helperText}
        />
      </div>
    );
  },
);

Input.displayName = "Input";
