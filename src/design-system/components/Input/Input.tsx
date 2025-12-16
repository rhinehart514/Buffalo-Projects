"use client";

/**
 * Design System v2 - Input Component
 * "Effortless Premium" - Clean, consistent, great focus states
 */

import React, { forwardRef } from "react";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INPUT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Label text (renders Label above input) */
  label?: string;
  /** Error state */
  error?: boolean;
  /** Error message */
  errorMessage?: string;
  /** Helper text below input */
  helperText?: string;
  /** Icon on the left */
  leftIcon?: React.ReactNode;
  /** Icon on the right */
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = "text",
      error,
      errorMessage,
      label,
      helperText,
      leftIcon,
      rightIcon,
      ...props
    },
    ref,
  ) => {
    const hasIcons = leftIcon || rightIcon;

    const inputElement = (
      <div className={cn("relative", hasIcons && "flex items-center")}>
        {leftIcon && (
          <span className="absolute left-3 text-[#525252] pointer-events-none">
            {leftIcon}
          </span>
        )}
        <input
          type={type}
          ref={ref}
          className={cn(
            // Base styles
            "w-full",
            "bg-[#0A0A0A]",
            "border border-[rgba(255,255,255,0.06)]",
            "rounded-md",
            "px-3.5 py-2.5",
            "text-base text-white",
            "placeholder:text-[#525252]",
            // Transitions
            "transition-all duration-150",
            // Hover
            "hover:border-[rgba(255,255,255,0.1)]",
            // Focus - smooth ring animation
            "focus:outline-none",
            "focus:border-[#0070F3]",
            "focus:ring-2 focus:ring-[rgba(0,112,243,0.2)]",
            "focus:ring-offset-1 focus:ring-offset-black",
            // Focus-visible for keyboard users
            "focus-visible:ring-[rgba(0,112,243,0.3)]",
            // Disabled
            "disabled:bg-[#000000]",
            "disabled:text-[#404040]",
            "disabled:cursor-not-allowed",
            // Error state
            error && [
              "border-[#EF4444]",
              "focus:border-[#EF4444]",
              "focus:ring-[rgba(239,68,68,0.15)]",
            ],
            // Icon padding
            leftIcon && "pl-10",
            rightIcon && "pr-10",
            className,
          )}
          {...props}
        />
        {rightIcon && (
          <span className="absolute right-3 text-[#525252] pointer-events-none">
            {rightIcon}
          </span>
        )}
      </div>
    );

    // If there's a label, wrap everything
    if (label || helperText || (error && errorMessage)) {
      return (
        <div className="w-full space-y-1.5">
          {label && (
            <label className="block text-sm font-medium text-[#A3A3A3]">
              {label}
            </label>
          )}
          {inputElement}
          {helperText && !error && (
            <p className="text-sm text-[#525252]">{helperText}</p>
          )}
          {error && errorMessage && (
            <p className="text-sm text-[#EF4444]">{errorMessage}</p>
          )}
        </div>
      );
    }

    return inputElement;
  },
);

Input.displayName = "Input";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TEXTAREA
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Label text (renders Label above textarea) */
  label?: string;
  /** Error state */
  error?: boolean;
  /** Error message */
  errorMessage?: string;
  /** Helper text below textarea */
  helperText?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, errorMessage, label, helperText, ...props }, ref) => {
    const textareaElement = (
      <textarea
        ref={ref}
        className={cn(
          // Base styles
          "w-full min-h-[120px]",
          "bg-[#0A0A0A]",
          "border border-[rgba(255,255,255,0.06)]",
          "rounded-md",
          "px-3.5 py-2.5",
          "text-base text-white",
          "placeholder:text-[#525252]",
          "resize-y",
          // Transitions
          "transition-all duration-150",
          // Hover
          "hover:border-[rgba(255,255,255,0.1)]",
          // Focus - smooth ring animation
          "focus:outline-none",
          "focus:border-[#0070F3]",
          "focus:ring-2 focus:ring-[rgba(0,112,243,0.2)]",
          "focus:ring-offset-1 focus:ring-offset-black",
          // Focus-visible for keyboard users
          "focus-visible:ring-[rgba(0,112,243,0.3)]",
          // Disabled
          "disabled:bg-[#000000]",
          "disabled:text-[#404040]",
          "disabled:cursor-not-allowed",
          // Error state
          error && [
            "border-[#EF4444]",
            "focus:border-[#EF4444]",
            "focus:ring-[rgba(239,68,68,0.15)]",
          ],
          className,
        )}
        {...props}
      />
    );

    // If there's a label, wrap everything
    if (label || helperText || (error && errorMessage)) {
      return (
        <div className="w-full space-y-1.5">
          {label && (
            <label className="block text-sm font-medium text-[#A3A3A3]">
              {label}
            </label>
          )}
          {textareaElement}
          {helperText && !error && (
            <p className="text-sm text-[#525252]">{helperText}</p>
          )}
          {error && errorMessage && (
            <p className="text-sm text-[#EF4444]">{errorMessage}</p>
          )}
        </div>
      );
    }

    return textareaElement;
  },
);

Textarea.displayName = "Textarea";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LABEL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface LabelProps
  extends React.LabelHTMLAttributes<HTMLLabelElement> {
  /** Required indicator */
  required?: boolean;
}

export const Label = forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, children, required, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={cn(
          "block text-sm font-medium text-[#A3A3A3] mb-1.5",
          className,
        )}
        {...props}
      >
        {children}
        {required && <span className="text-[#EF4444] ml-1">*</span>}
      </label>
    );
  },
);

Label.displayName = "Label";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FORM FIELD (Label + Input wrapper)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} required={required}>
        {label}
      </Label>
      {children}
      {hint && !error && <p className="text-sm text-[#525252]">{hint}</p>}
      {error && <p className="text-sm text-[#EF4444]">{error}</p>}
    </div>
  );
}
