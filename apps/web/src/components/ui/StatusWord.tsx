import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export type TelemetryTone =
  | "live"
  | "done"
  | "building"
  | "queued"
  | "failed"
  | "idle";

interface StatusWordProps extends ComponentPropsWithoutRef<"span"> {
  status: TelemetryTone;
}

// Status is a word in its tone ink: no dot, pill or box. Blue stays rationed
// to what is genuinely live.
const TONE_INK: Record<TelemetryTone, string> = {
  live: "text-[var(--bp-signal-ink)]",
  done: "text-[var(--bp-success)]",
  building: "text-[var(--bp-warning)]",
  queued: "text-[var(--bp-text-muted)]",
  failed: "text-[var(--bp-destructive)]",
  idle: "text-[var(--bp-text-muted)]",
};

const DEFAULT_WORD: Record<TelemetryTone, string> = {
  live: "Live",
  done: "Done",
  building: "Building",
  queued: "Queued",
  failed: "Failed",
  idle: "Idle",
};

/** A status stated as a word; the word is its accessible name. */
export function StatusWord({
  status,
  className,
  children,
  ...props
}: StatusWordProps) {
  return (
    <span
      data-slot="status-word"
      data-status={status}
      className={cn("font-medium", TONE_INK[status], className)}
      {...props}
    >
      {children ?? DEFAULT_WORD[status]}
    </span>
  );
}
