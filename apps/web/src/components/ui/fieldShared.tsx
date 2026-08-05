import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const fieldBase = cn(
  "w-full rounded-input border border-input bg-background text-foreground text-[0.9375rem]",
  "placeholder:text-foreground-secondary/55",
  "transition-[background-color,border-color] duration-150",
  "hover:border-border-hover",
  "focus-visible:border-foreground-secondary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground/20 focus-visible:ring-offset-0",
);

export const fieldError = cn(
  "border-destructive/55",
  "focus-visible:border-destructive focus-visible:ring-destructive/35",
);

export const fieldLabel = "mb-2 block text-sm font-medium text-foreground";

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
  if (!message) {
    return null;
  }

  return (
    <p
      id={id}
      data-slot="field-message"
      className={cn(
        "mt-1.5 text-xs",
        error ? "text-destructive" : "text-foreground-secondary",
      )}
    >
      {message}
    </p>
  );
}
