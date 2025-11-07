/**
 * Input - Unified Design System
 * YC/SF clean borders + OpenAI smooth focus
 * Perfect balance of minimal and delightful
 */

"use client";

import { motion, AnimatePresence } from "framer-motion";
import type { ComponentPropsWithoutRef } from "react";
import type React from "react";
import { forwardRef, useState } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

interface InputProps extends ComponentPropsWithoutRef<"input"> {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helperText,
      error,
      leftIcon,
      rightIcon,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const [isFocused, setIsFocused] = useState(false);
    const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;
    const hasError = Boolean(error);

    return (
      <div className="w-full">
        {/* Label */}
        {label && (
          <motion.label
            htmlFor={inputId}
            className="mb-2 block text-sm font-medium text-white/90"
            initial={{ opacity: 0, x: -2 }}
            animate={{ opacity: 1, x: 0 }}
            transition={ANIMATIONS.transition.butter}
          >
            {label}
          </motion.label>
        )}

        {/* Input container */}
        <div className="relative">
          {/* Left icon */}
          {leftIcon && (
            <motion.div
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              animate={{
                color: isFocused
                  ? "rgba(255,255,255,0.8)"
                  : "rgba(255,255,255,0.4)",
              }}
              transition={ANIMATIONS.transition.smooth}
            >
              {leftIcon}
            </motion.div>
          )}

          {/* Input field - YC/SF style base */}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              // Base styles
              "w-full rounded-md px-4 py-2.5",
              "bg-black text-white",
              "text-[0.9375rem]", // 15px - YC standard
              "placeholder:text-white/40",
              "transition-all duration-200",
              // Border - YC/SF minimal
              "border border-white/10",
              "hover:border-white/20",
              // Focus - OpenAI smooth
              "focus:border-white/40 focus:outline-none",
              // Error state
              hasError &&
                "border-red-500/50 focus:border-red-500",
              // Icon padding
              leftIcon && "pl-10",
              rightIcon && "pr-10",
              className
            )}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            {...props}
          />

          {/* Right icon */}
          {rightIcon && (
            <motion.div
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              animate={{
                color: isFocused
                  ? "rgba(255,255,255,0.8)"
                  : "rgba(255,255,255,0.4)",
              }}
              transition={ANIMATIONS.transition.smooth}
            >
              {rightIcon}
            </motion.div>
          )}

          {/* Animated focus ring */}
          <AnimatePresence>
            {isFocused && !hasError && (
              <motion.div
                className="pointer-events-none absolute inset-0 rounded-md"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={ANIMATIONS.transition.butter}
              >
                <div className="absolute inset-0 rounded-md ring-2 ring-white/20 ring-offset-2 ring-offset-black" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Helper text or error */}
        <AnimatePresence mode="wait">
          {(helperText || error) && (
            <motion.p
              key={error ? "error" : "helper"}
              className={cn(
                "mt-1.5 text-xs",
                error ? "text-red-400" : "text-white/50"
              )}
              initial={{ opacity: 0, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={ANIMATIONS.transition.butter}
            >
              {error || helperText}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    );
  }
);

Input.displayName = "Input";

// Textarea variant
interface TextareaProps extends ComponentPropsWithoutRef<"textarea"> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    { label, helperText, error, className, id, ...props },
    ref
  ) => {
    const [isFocused, setIsFocused] = useState(false);
    const textareaId =
      id || `textarea-${Math.random().toString(36).substr(2, 9)}`;
    const hasError = Boolean(error);

    return (
      <div className="w-full">
        {label && (
          <motion.label
            htmlFor={textareaId}
            className="mb-2 block text-sm font-medium text-white/90"
            initial={{ opacity: 0, x: -2 }}
            animate={{ opacity: 1, x: 0 }}
            transition={ANIMATIONS.transition.butter}
          >
            {label}
          </motion.label>
        )}

        <div className="relative">
          <textarea
            ref={ref}
            id={textareaId}
            className={cn(
              "w-full rounded-md px-4 py-3",
              "bg-black text-white",
              "text-[0.9375rem]",
              "placeholder:text-white/40",
              "resize-none",
              "transition-all duration-200",
              "border border-white/10",
              "hover:border-white/20",
              "focus:border-white/40 focus:outline-none",
              hasError && "border-red-500/50 focus:border-red-500",
              className
            )}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            {...props}
          />

          <AnimatePresence>
            {isFocused && !hasError && (
              <motion.div
                className="pointer-events-none absolute inset-0 rounded-md"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={ANIMATIONS.transition.butter}
              >
                <div className="absolute inset-0 rounded-md ring-2 ring-white/20 ring-offset-2 ring-offset-black" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait">
          {(helperText || error) && (
            <motion.p
              key={error ? "error" : "helper"}
              className={cn(
                "mt-1.5 text-xs",
                error ? "text-red-400" : "text-white/50"
              )}
              initial={{ opacity: 0, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={ANIMATIONS.transition.butter}
            >
              {error || helperText}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    );
  }
);

Textarea.displayName = "Textarea";
