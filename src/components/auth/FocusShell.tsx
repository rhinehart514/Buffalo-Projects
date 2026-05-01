"use client";

import { m } from "framer-motion";
import Link from "next/link";
import type { InputHTMLAttributes, ReactNode } from "react";

import { butterTransition, scaleIn } from "@/lib/animations";
import { cn } from "@/lib/utils";

/**
 * FocusShell — single-purpose centered glass card on void.
 *
 * Per PAGES.md §1.3: max-width 440px, 32px padding, ambient blue glow,
 * centered logo above card, fine print below.
 */
export function FocusShell({
  children,
  fineprint,
  cardClassName,
  maxWidth = 440,
}: {
  children: ReactNode;
  fineprint?: ReactNode;
  cardClassName?: string;
  maxWidth?: number;
}) {
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
      {/* Ambient blue glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(59,130,246,0.09) 0%, transparent 70%)",
          opacity: 0.35,
        }}
      />

      {/* Logo */}
      <Link
        href="/"
        className="relative z-10 mb-6 text-[15px] font-semibold tracking-tight text-foreground hover:opacity-80 transition-opacity"
        aria-label="Buffalo Projects home"
      >
        Buffalo Projects
      </Link>

      {/* Card */}
      <m.div
        variants={scaleIn}
        initial="initial"
        animate="animate"
        transition={butterTransition}
        className={cn(
          "relative z-10 w-full rounded-card border border-glass-border bg-glass-fill p-8 backdrop-blur-surface",
          "shadow-[0_8px_40px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.03)]",
          cardClassName,
        )}
        style={{ maxWidth }}
      >
        {children}
      </m.div>

      {fineprint && (
        <div
          className="relative z-10 mt-4 w-full text-center"
          style={{ maxWidth }}
        >
          {fineprint}
        </div>
      )}
    </div>
  );
}

export function AuthDivider({ label = "or" }: { label?: string }) {
  return (
    <div className="relative my-6 flex items-center gap-3">
      <div className="h-px flex-1 bg-[rgba(255,255,255,0.063)]" />
      <span className="text-[12px] font-medium text-foreground-secondary">
        {label}
      </span>
      <div className="h-px flex-1 bg-[rgba(255,255,255,0.063)]" />
    </div>
  );
}

interface AuthInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label: string;
  error?: string | null;
  rightSlot?: ReactNode;
  labelRightSlot?: ReactNode;
}

export function AuthInput({
  label,
  error,
  rightSlot,
  labelRightSlot,
  id,
  className,
  ...props
}: AuthInputProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="block text-[13px] font-medium text-foreground-secondary"
        >
          {label}
        </label>
        {labelRightSlot}
      </div>
      <div
        className={cn(
          "relative flex h-11 items-center rounded-button border bg-[rgba(255,255,255,0.024)] backdrop-blur-surface transition-colors",
          error
            ? "border-[rgba(232,93,93,0.5)]"
            : "border-[rgba(255,255,255,0.063)] focus-within:border-[rgba(59,130,246,0.4)]",
        )}
      >
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "h-full w-full bg-transparent px-3.5 text-[14px] text-foreground placeholder:text-foreground-secondary/60 outline-none disabled:opacity-60",
            rightSlot && "pr-10",
            className,
          )}
          {...props}
        />
        {rightSlot && (
          <div className="absolute right-3 flex items-center">{rightSlot}</div>
        )}
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-[12px] text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
