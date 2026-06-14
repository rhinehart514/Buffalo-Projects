/**
 * Input - compact text fields aligned with the Composer surface.
 *
 * Focus rings are pure CSS (focus-visible) so they survive the error state
 * and respect prefers-reduced-motion without per-field JS animation.
 */

"use client";

import { m, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import type React from "react";
import { forwardRef, useId } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

/** Shared field chrome — border, hover, and a focus-visible ring that
 *  re-tints (not disappears) when the field is invalid. */
const fieldBase = cn(
  "w-full rounded-input bg-background text-foreground text-[0.9375rem]",
  "placeholder:text-foreground-secondary/55",
  "border border-border",
  "transition-[background-color,border-color,box-shadow] duration-150",
  "hover:border-border-hover",
  // Brand-blue focus across all form fields (the `success` channel = blue).
  "focus-visible:outline-hidden focus-visible:border-success",
  "focus-visible:ring-2 focus-visible:ring-success/35",
  "focus-visible:ring-offset-2 focus-visible:ring-offset-background",
);

const fieldError = cn(
  "border-destructive/55",
  "focus-visible:border-destructive focus-visible:ring-destructive/35",
);

const labelClass = "mb-2 block text-sm font-medium text-foreground";

function FieldMessage({
  id,
  error,
  helperText,
}: {
  id: string;
  error?: string;
  helperText?: string;
}) {
  const message = error || helperText;
  return (
    <AnimatePresence mode="wait">
      {message && (
        <m.p
          key={error ? "error" : "helper"}
          id={id}
          className={cn(
            "mt-1.5 text-xs",
            error ? "text-destructive" : "text-foreground-secondary",
          )}
          initial={{ opacity: 0, y: -2 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -2 }}
          transition={ANIMATIONS.transition.butter}
        >
          {message}
        </m.p>
      )}
    </AnimatePresence>
  );
}

interface InputProps extends ComponentPropsWithoutRef<"input"> {
  label?: string;
  helperText?: string;
  error?: string;
  invalid?: boolean;
  containerClassName?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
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
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);
    const descriptionId = `${inputId}-description`;
    const hasMessage = Boolean(error || helperText);

    return (
      <div className={cn("w-full", containerClassName)}>
        {label && (
          <label htmlFor={inputId} className={labelClass}>
            {label}
          </label>
        )}

        <div className="relative">
          {/* Field renders first so absolutely-positioned icons can read its
              focus state via `peer-focus`. */}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={hasError || undefined}
            aria-describedby={hasMessage ? descriptionId : undefined}
            className={cn(
              "peer",
              fieldBase,
              "px-4 py-2.5",
              hasError && fieldError,
              leftIcon && "pl-10",
              rightIcon && "pr-10",
              className,
            )}
            {...props}
          />

          {leftIcon && (
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-secondary transition-colors peer-focus:text-foreground/80">
              {leftIcon}
            </div>
          )}

          {rightIcon && (
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-foreground-secondary transition-colors peer-focus:text-foreground/80">
              {rightIcon}
            </div>
          )}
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

interface TextareaProps extends ComponentPropsWithoutRef<"textarea"> {
  label?: string;
  helperText?: string;
  error?: string;
  invalid?: boolean;
  containerClassName?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      helperText,
      error,
      invalid,
      containerClassName,
      className,
      id,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const textareaId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);
    const descriptionId = `${textareaId}-description`;
    const hasMessage = Boolean(error || helperText);

    return (
      <div className={cn("w-full", containerClassName)}>
        {label && (
          <label htmlFor={textareaId} className={labelClass}>
            {label}
          </label>
        )}

        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={hasError || undefined}
          aria-describedby={hasMessage ? descriptionId : undefined}
          className={cn(
            fieldBase,
            "resize-none px-4 py-3",
            hasError && fieldError,
            className,
          )}
          {...props}
        />

        <FieldMessage
          id={descriptionId}
          error={error}
          helperText={helperText}
        />
      </div>
    );
  },
);

Textarea.displayName = "Textarea";

interface SelectProps extends ComponentPropsWithoutRef<"select"> {
  label?: string;
  helperText?: string;
  error?: string;
  invalid?: boolean;
  containerClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      helperText,
      error,
      invalid,
      containerClassName,
      className,
      id,
      children,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const selectId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);
    const descriptionId = `${selectId}-description`;
    const hasMessage = Boolean(error || helperText);

    return (
      <div className={cn("w-full", containerClassName)}>
        {label && (
          <label htmlFor={selectId} className={labelClass}>
            {label}
          </label>
        )}

        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={hasError || undefined}
            aria-describedby={hasMessage ? descriptionId : undefined}
            className={cn(
              fieldBase,
              "h-10 appearance-none px-4 pr-10",
              hasError && fieldError,
              className,
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-foreground-secondary"
            aria-hidden
          />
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

Select.displayName = "Select";
