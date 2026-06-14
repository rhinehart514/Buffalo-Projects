/**
 * Kbd — keyboard-shortcut micro-chip (Linear-style).
 *
 * A static mono hint for keyboard input: ⌘K, "N then I". Hairline border,
 * text-[11px], tabular-nums, tertiary ink. Never an affordance — it never
 * receives focus, never reacts to hover, never animates. It lives inside
 * buttons, menu rows, and the CommandMenu to show the shortcut that fires
 * the same action.
 *
 * Pass a string (rendered verbatim) or compose multiple keys via the
 * `keys` array — each key gets its own chip, joined by a quiet separator
 * (default "then") so "N then I" reads as two presses, while a single
 * combo like "⌘K" stays one chip.
 */

import type { ComponentPropsWithoutRef } from "react";
import { Fragment } from "react";

import { cn } from "@/lib/utils";

const chip = cn(
  "inline-flex h-[18px] min-w-[18px] items-center justify-center",
  "rounded-badge border border-border bg-transparent px-1.5",
  "font-mono text-[11px] leading-none tabular-nums text-foreground-tertiary",
  "select-none",
);

export interface KbdProps extends ComponentPropsWithoutRef<"kbd"> {
  /**
   * One or more keys. A single string renders as one chip (`"⌘K"`); an
   * array renders one chip per entry joined by `separator` (`["N", "I"]`
   * → "N then I"). When omitted, `children` is rendered as a single chip.
   */
  keys?: string | readonly string[];
  /** Word between multi-key chips. Defaults to "then". */
  separator?: string;
}

export function Kbd({
  keys,
  separator = "then",
  className,
  children,
  ...props
}: KbdProps) {
  const parts =
    keys === undefined ? null : Array.isArray(keys) ? keys : [keys as string];

  // Single chip path (string `keys`, or plain children).
  if (parts === null || parts.length <= 1) {
    return (
      <kbd className={cn(chip, className)} {...props}>
        {parts ? parts[0] : children}
      </kbd>
    );
  }

  // Multi-key path: chips separated by a quiet connector word.
  return (
    <span
      className="inline-flex items-center gap-1 align-middle"
      data-slot="kbd-group"
    >
      {parts.map((part, i) => (
        <Fragment key={`${part}-${i}`}>
          {i > 0 ? (
            <span className="text-[10px] text-foreground-tertiary">
              {separator}
            </span>
          ) : null}
          <kbd className={cn(chip, className)} {...props}>
            {part}
          </kbd>
        </Fragment>
      ))}
    </span>
  );
}
