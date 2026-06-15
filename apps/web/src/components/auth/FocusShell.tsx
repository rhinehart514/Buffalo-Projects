"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import Link from "next/link";
import type {
  ComponentPropsWithoutRef,
  InputHTMLAttributes,
  ReactNode,
} from "react";

import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardMeta,
  CardTitle,
  Input,
} from "@/components/ui-next";
import { Surface } from "@/components/ui-next/Surface";
import { ANIMATIONS } from "@/lib/animations";
import { vtStyle } from "@/lib/continuity";
import { cn } from "@/lib/utils";

/**
 * FocusShell — single-purpose centered glass card on void.
 *
 * centered logo above card, fine print below.
 */
export function FocusShell({
  children,
  fineprint,
  cardClassName,
  align = "center",
  maxWidth = 440,
  variant = "card",
  vtName,
}: {
  children: ReactNode;
  fineprint?: ReactNode;
  cardClassName?: string;
  align?: "center" | "top";
  maxWidth?: number;
  /**
   * "card" — the focused single-purpose card (auth forms).
   * "band" — an open layout with no card chrome, for wide working surfaces
   * like the join work step (DESIGN.md: sections are bands, not cards).
   */
  variant?: "card" | "band";
  /**
   * CONTINUITY: the shared view-transition name this shell carries on the
   * RECEIVING side. The join screen passes `VT_RECORD` so the landing's record
   * preview morphs into this shell instead of hard-cutting. Leave undefined on
   * signin/signup — only one element per page may claim a given name.
   */
  vtName?: string;
}) {
  const vt = vtName ? vtStyle(vtName) : undefined;
  return (
    <div
      className={cn(
        "relative flex min-h-[100dvh] flex-col items-center overflow-x-hidden bg-background px-4 text-foreground",
        align === "top"
          ? "justify-start pb-12 pt-24"
          : "justify-center pb-12 pt-24",
      )}
    >
      {/* Brand wordmark lives in the (auth) nav header — no duplicate here. */}
      {variant === "band" ? (
        <div className="relative z-10 w-full" style={{ maxWidth, ...vt }}>
          {children}
        </div>
      ) : (
        <Card
          animated
          variant="raised"
          padding="lg"
          radius="lg"
          className={cn(
            "relative z-10 w-full ring-1 ring-border/60",
            cardClassName,
          )}
          style={{ maxWidth, ...vt }}
        >
          {children}
        </Card>
      )}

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
      <div className="h-px flex-1 bg-border" />
      <span className="text-[12px] font-medium text-foreground-secondary">
        {label}
      </span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}

export function AuthEyebrow({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <CardMeta className={cn("text-success", className)} {...props}>
      {children}
    </CardMeta>
  );
}

export function AuthHeader({
  eyebrow,
  title,
  description,
  titleAs = "h1",
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  titleAs?: "h1" | "h2" | "h3" | "h4";
  className?: string;
}) {
  return (
    <CardHeader className={cn("mb-6 gap-1.5", className)}>
      {eyebrow && <AuthEyebrow>{eyebrow}</AuthEyebrow>}
      <CardTitle
        as={titleAs}
        className="font-sans text-2xl font-semibold tracking-normal"
      >
        {title}
      </CardTitle>
      {description && (
        <CardDescription className="text-[13px] leading-5">
          {description}
        </CardDescription>
      )}
    </CardHeader>
  );
}

export function AuthTextLink({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Link>) {
  return (
    <Link
      className={cn(
        "font-medium text-success underline-offset-2 transition-colors hover:text-success/80 hover:underline",
        className,
      )}
      {...props}
    />
  );
}

export function AuthInlineButton({
  className,
  ...props
}: ComponentPropsWithoutRef<"button">) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        "h-auto px-0 py-0 text-[12px] font-medium hover:bg-transparent hover:text-success hover:underline",
        className,
      )}
      {...props}
    />
  );
}

export function AuthIconButton({
  className,
  ...props
}: ComponentPropsWithoutRef<"button">) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className={cn("size-6 rounded-button p-0 hover:bg-muted", className)}
      {...props}
    />
  );
}

/**
 * AuthAlert — error/notice alert with enter/exit motion.
 *
 * The alert animates itself on mount and unmount; wrap the conditional render
 * at the call site in {@link AuthAlertPresence} so the exit animation can play
 * before React removes it (e.g.
 * `<AuthAlertPresence>{error && <AuthAlert>…</AuthAlert>}</AuthAlertPresence>`).
 */
export function AuthAlert({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  const reduce = useReducedMotion() ?? false;
  return (
    <m.div
      variants={ANIMATIONS.enter.resolve(reduce)}
      initial="initial"
      animate="animate"
      exit="exit"
    >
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
    </m.div>
  );
}

/**
 * AuthAlertPresence — wraps a conditionally rendered {@link AuthAlert} so its
 * enter/exit motion runs. `initial={false}` keeps an alert already present on
 * first paint from animating in unprompted.
 */
export function AuthAlertPresence({ children }: { children: ReactNode }) {
  return <AnimatePresence initial={false}>{children}</AnimatePresence>;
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
      className={cn(
        "h-11 rounded-button text-[14px] font-semibold disabled:bg-muted disabled:text-foreground-secondary disabled:opacity-100",
        className,
      )}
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
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="block text-[13px] font-medium text-foreground-secondary"
        >
          {label}
        </label>
        {labelRightSlot}
      </div>
      <div className="relative">
        <Input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          invalid={!!error}
          className={cn(
            "h-11 rounded-button bg-card px-3.5 py-0 text-[14px] disabled:opacity-60",
            rightSlot && "pr-10",
            className,
          )}
          {...props}
        />
        {rightSlot && (
          <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
            {rightSlot}
          </div>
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
