"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import type {
  ComponentPropsWithoutRef,
  InputHTMLAttributes,
  ReactNode,
} from "react";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import {
  Plate,
  PlateDescription,
  PlateHeader,
  PlateTitle,
} from "@/components/ui/Plate";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

/** Sentence-case context line above the title; no tracked caps. */
function AuthEyebrow({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <p className={cn("text-control text-ink-2", className)} {...props}>
      {children}
    </p>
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
    <PlateHeader className={cn("mb-6 gap-2", className)}>
      {eyebrow && <AuthEyebrow>{eyebrow}</AuthEyebrow>}
      <PlateTitle
        as={titleAs}
        className="font-sans text-page font-medium leading-tight tracking-display"
      >
        {title}
      </PlateTitle>
      {description && (
        <PlateDescription className="text-body leading-body">
          {description}
        </PlateDescription>
      )}
    </PlateHeader>
  );
}

export function AuthTextLink({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Link>) {
  return (
    <Link
      className={cn(
        "font-medium text-ink underline underline-offset-2 transition-colors hover:text-ink-2",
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
        "h-auto px-0 py-0 text-meta font-medium hover:bg-transparent hover:text-action hover:underline",
        className,
      )}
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
      <Plate
        role="alert"
        radius="sm"
        padding="sm"
        className={cn(
          "border-error/30 bg-error/10 text-meta text-error-ink",
          className,
        )}
        {...props}
      >
        {children}
      </Plate>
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
      variant="continuation"
      size="lg"
      status={isLoading ? "pending" : undefined}
      disabled={disabled}
      className={cn(
        "h-11 w-full text-body font-medium disabled:bg-well disabled:text-ink-2 disabled:opacity-100",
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
    <Field.Root className="flex flex-col gap-2" invalid={Boolean(error)}>
      <div className="flex items-center justify-between">
        <Field.Label htmlFor={id} className="mb-0 text-control text-ink-2">
          {label}
        </Field.Label>
        {labelRightSlot}
      </div>
      <div className="relative">
        <Input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "h-11 rounded-control bg-card px-6 py-0 text-body disabled:opacity-60",
            rightSlot && "pr-6",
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
        <Field.Error id={`${id}-error`} match className="mt-0 text-meta">
          {error}
        </Field.Error>
      )}
    </Field.Root>
  );
}
