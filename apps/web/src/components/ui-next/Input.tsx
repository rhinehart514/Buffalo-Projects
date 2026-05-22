/**
 * Input - compact text fields aligned with the Composer surface.
 */

"use client";

import { m, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import type React from "react";
import { forwardRef, useId, useState } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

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
    const [isFocused, setIsFocused] = useState(false);
    const generatedId = useId();
    const inputId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);

    return (
      <div className={cn("w-full", containerClassName)}>
        {/* Label */}
        {label && (
          <m.label
            htmlFor={inputId}
            className="mb-2 block text-sm font-medium text-foreground"
            initial={{ opacity: 0, x: -2 }}
            animate={{ opacity: 1, x: 0 }}
            transition={ANIMATIONS.transition.butter}
          >
            {label}
          </m.label>
        )}

        {/* Input container */}
        <div className="relative">
          {/* Left icon */}
          {leftIcon && (
            <div
              className={cn(
                "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 transition-colors",
                isFocused ? "text-foreground/80" : "text-foreground-secondary",
              )}
            >
              {leftIcon}
            </div>
          )}

          {/* Input field */}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              // Base styles
              "w-full rounded-input px-4 py-2.5",
              "bg-background text-foreground",
              "text-[0.9375rem]", // 15px - YC standard
              "placeholder:text-foreground-secondary/40",
              "transition-[background-color,border-color,color,box-shadow,opacity] duration-200",
              // Border
              "border border-border",
              "hover:border-border-hover",
              // Focus
              "focus:border-ring focus:outline-none",
              // Error state
              hasError && "border-destructive/50 focus:border-destructive",
              // Icon padding
              leftIcon && "pl-10",
              rightIcon && "pr-10",
              className,
            )}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            {...props}
          />

          {/* Right icon */}
          {rightIcon && (
            <div
              className={cn(
                "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 transition-colors",
                isFocused ? "text-foreground/80" : "text-foreground-secondary",
              )}
            >
              {rightIcon}
            </div>
          )}

          {/* Animated focus ring */}
          <AnimatePresence>
            {isFocused && !hasError && (
              <m.div
                className="pointer-events-none absolute inset-0 rounded-input"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={ANIMATIONS.transition.butter}
              >
                <div className="absolute inset-0 rounded-input ring-2 ring-ring/25 ring-offset-2 ring-offset-background" />
              </m.div>
            )}
          </AnimatePresence>
        </div>

        {/* Helper text or error */}
        <AnimatePresence mode="wait">
          {(helperText || error) && (
            <m.p
              key={error ? "error" : "helper"}
              className={cn(
                "mt-1.5 text-xs",
                error ? "text-destructive" : "text-foreground-secondary",
              )}
              initial={{ opacity: 0, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={ANIMATIONS.transition.butter}
            >
              {error || helperText}
            </m.p>
          )}
        </AnimatePresence>
      </div>
    );
  },
);

Input.displayName = "Input";

// Textarea variant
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
    const [isFocused, setIsFocused] = useState(false);
    const generatedId = useId();
    const textareaId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);

    return (
      <div className={cn("w-full", containerClassName)}>
        {label && (
          <m.label
            htmlFor={textareaId}
            className="mb-2 block text-sm font-medium text-foreground"
            initial={{ opacity: 0, x: -2 }}
            animate={{ opacity: 1, x: 0 }}
            transition={ANIMATIONS.transition.butter}
          >
            {label}
          </m.label>
        )}

        <div className="relative">
          <textarea
            ref={ref}
            id={textareaId}
            className={cn(
              "w-full rounded-input px-4 py-3",
              "bg-background text-foreground",
              "text-[0.9375rem]",
              "placeholder:text-foreground-secondary/40",
              "resize-none",
              "transition-[background-color,border-color,color,box-shadow,opacity] duration-200",
              "border border-border",
              "hover:border-border-hover",
              "focus:border-ring focus:outline-none",
              hasError && "border-destructive/50 focus:border-destructive",
              className,
            )}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            {...props}
          />

          <AnimatePresence>
            {isFocused && !hasError && (
              <m.div
                className="pointer-events-none absolute inset-0 rounded-input"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={ANIMATIONS.transition.butter}
              >
                <div className="absolute inset-0 rounded-input ring-2 ring-ring/25 ring-offset-2 ring-offset-background" />
              </m.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait">
          {(helperText || error) && (
            <m.p
              key={error ? "error" : "helper"}
              className={cn(
                "mt-1.5 text-xs",
                error ? "text-destructive" : "text-foreground-secondary",
              )}
              initial={{ opacity: 0, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={ANIMATIONS.transition.butter}
            >
              {error || helperText}
            </m.p>
          )}
        </AnimatePresence>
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
    const [isFocused, setIsFocused] = useState(false);
    const generatedId = useId();
    const selectId = id || generatedId;
    const hasError = Boolean(error) || Boolean(invalid);

    return (
      <div className={cn("w-full", containerClassName)}>
        {label && (
          <m.label
            htmlFor={selectId}
            className="mb-2 block text-sm font-medium text-foreground"
            initial={{ opacity: 0, x: -2 }}
            animate={{ opacity: 1, x: 0 }}
            transition={ANIMATIONS.transition.butter}
          >
            {label}
          </m.label>
        )}

        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            className={cn(
              "h-10 w-full appearance-none rounded-input border border-border bg-background px-4 pr-10",
              "text-[0.9375rem] text-foreground transition-[background-color,border-color,color,box-shadow,opacity] duration-200",
              "hover:border-border-hover focus:border-ring focus:outline-none",
              hasError && "border-destructive/50 focus:border-destructive",
              className,
            )}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-foreground-secondary"
            aria-hidden
          />

          <AnimatePresence>
            {isFocused && !hasError && (
              <m.div
                className="pointer-events-none absolute inset-0 rounded-input"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={ANIMATIONS.transition.butter}
              >
                <div className="absolute inset-0 rounded-input ring-2 ring-ring/25 ring-offset-2 ring-offset-background" />
              </m.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait">
          {(helperText || error) && (
            <m.p
              key={error ? "error" : "helper"}
              className={cn(
                "mt-1.5 text-xs",
                error ? "text-destructive" : "text-foreground-secondary",
              )}
              initial={{ opacity: 0, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={ANIMATIONS.transition.butter}
            >
              {error || helperText}
            </m.p>
          )}
        </AnimatePresence>
      </div>
    );
  },
);

Select.displayName = "Select";
