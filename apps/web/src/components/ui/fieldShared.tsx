import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const fieldBase = cn(
  "w-full rounded-input border border-input bg-background text-base text-foreground sm:text-[0.9375rem]",
  "placeholder:text-foreground-secondary/55",
  "transition-[background-color,border-color,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
  "hover:border-border-hover disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-input",
  "read-only:bg-muted/20",
  "focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
);

export const fieldError = cn(
  "border-destructive/60 hover:border-destructive/75",
  "focus-visible:border-destructive focus-visible:ring-destructive/35",
);

export const fieldLabel =
  "mb-2 block text-[0.8125rem] font-medium leading-5 text-foreground";

export function FieldMessage({
  id,
  error,
  helperText,
}: {
  id: string;
  error?: string;
  helperText?: ReactNode;
}) {
  const message = error || helperText;
  const hasMessage = Boolean(message);

  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-[var(--bp-motion-state)] ease-[var(--bp-ease-settle)] motion-reduce:transition-none",
        hasMessage
          ? "grid-rows-[1fr] opacity-100"
          : "grid-rows-[0fr] opacity-0",
      )}
      aria-hidden={!hasMessage}
    >
      <p
        id={id}
        data-slot="field-message"
        role={error ? "alert" : undefined}
        className={cn(
          "min-h-0 overflow-hidden pt-1.5 text-xs leading-5",
          error ? "text-destructive" : "text-foreground-secondary",
        )}
      >
        {message}
      </p>
    </div>
  );
}
