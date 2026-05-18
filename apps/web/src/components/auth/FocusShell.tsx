"use client";

import { m } from "framer-motion";
import Link from "next/link";
import type {
  ComponentPropsWithoutRef,
  InputHTMLAttributes,
  ReactNode,
} from "react";

import { Button } from "@/components/ui-next";
import { Surface } from "@/components/ui-next/Surface";
import { butterTransition, scaleIn } from "@/lib/animations";
import { cn } from "@/lib/utils";

/**
 * FocusShell — single-purpose centered glass card on void.
 *
 * Per docs/product/PAGES.md §1.3: max-width 440px, 32px padding, ambient blue glow,
 * centered logo above card, fine print below.
 */
export function FocusShell({
  children,
  fineprint,
  cardClassName,
  align = "center",
  maxWidth = 440,
}: {
  children: ReactNode;
  fineprint?: ReactNode;
  cardClassName?: string;
  align?: "center" | "top";
  maxWidth?: number;
}) {
  return (
    <div
      className={cn(
        "relative flex min-h-[100dvh] flex-col items-center overflow-x-hidden bg-background px-4 text-foreground",
        align === "top" ? "justify-start pb-12 pt-24" : "justify-center py-12",
      )}
    >
      {/* Logo */}
      <Link
        href="/"
        className="relative z-10 mb-6 text-[15px] font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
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
          "relative z-10 w-full rounded-card border border-glass-border bg-surface-elevated p-8 shadow-2xl",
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
      <div className="h-px flex-1 bg-glass-border" />
      <span className="text-[12px] font-medium text-foreground-secondary">
        {label}
      </span>
      <div className="h-px flex-1 bg-glass-border" />
    </div>
  );
}

export function AuthEyebrow({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <p
      className={cn(
        "text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary",
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
}

export function AuthTextLink({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Link>) {
  return (
    <Link
      className={cn(
        "font-medium text-primary underline-offset-2 transition-colors hover:text-primary/80 hover:underline",
        className,
      )}
      {...props}
    />
  );
}

export function AuthAlert({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <Surface
      role="alert"
      variant="panel"
      radius="sm"
      padding="sm"
      className={cn(
        "border-destructive/30 bg-destructive/10 text-[12px] text-destructive",
        className,
      )}
      {...props}
    >
      {children}
    </Surface>
  );
}

interface AuthSubmitButtonProps extends ComponentPropsWithoutRef<"button"> {
  isLoading?: boolean;
  loadingLabel?: ReactNode;
}

export function AuthSubmitButton({
  children,
  isLoading = false,
  loadingLabel,
  className,
  disabled,
  ...props
}: AuthSubmitButtonProps) {
  return (
    <Button
      type="submit"
      variant="primary"
      size="xl"
      block
      isLoading={isLoading}
      disabled={disabled}
      className={cn("h-11 rounded-full text-[14px] font-semibold", className)}
      {...props}
    >
      {isLoading ? loadingLabel : children}
    </Button>
  );
}

interface AuthInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "size"
> {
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
          "relative flex h-11 items-center rounded-button border bg-surface-elevated transition-colors",
          error
            ? "border-destructive/50"
            : "border-glass-border focus-within:border-glass-border-hover",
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
