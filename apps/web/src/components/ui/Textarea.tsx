"use client";

import { forwardRef, useId } from "react";
import type { ComponentPropsWithoutRef } from "react";

import { FieldMessage, fieldBase, fieldError, fieldLabel } from "./fieldShared";

import { cn } from "@/lib/utils";

export interface TextareaProps extends ComponentPropsWithoutRef<"textarea"> {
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
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const textareaId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);
    const descriptionId = `${textareaId}-description`;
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
            htmlFor={textareaId}
            className={fieldLabel}
          >
            {label}
          </label>
        ) : null}

        <textarea
          {...props}
          ref={ref}
          id={textareaId}
          data-slot="textarea"
          aria-invalid={hasError ? true : ariaInvalid}
          aria-describedby={describedBy}
          className={cn(
            fieldBase,
            "resize-none px-4 py-3",
            hasError && fieldError,
            className,
          )}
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
