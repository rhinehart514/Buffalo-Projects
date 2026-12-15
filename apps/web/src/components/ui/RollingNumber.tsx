"use client";

/**
 * RollingNumber - a count whose digits roll to a new value, with the change
 * ("+2", "−1") beside it for a moment. It never counts up on first paint:
 * the value it mounts with is simply shown, and only a later change moves.
 *
 * A change of `of` (the week a number is restated for) rolls the digits
 * without the change beside them: the count didn't change, the question did.
 * Reduced motion: the digits swap, the change shows and goes without a fade.
 * Text it can't read as a number ("–") is shown as it is.
 */

import NumberFlow from "@number-flow/react";
import { useEffect, useRef, useState } from "react";

const NUMBER = /^(−|-)?(\d+(?:\.\d+)?)(%?)$/u;

/** "12" → 12, "45%" → 45 with "%", "−3" → -3; null for anything else. */
export function readNumber(
  text: string,
): { readonly value: number; readonly suffix: string } | null {
  const match = NUMBER.exec(text.trim());
  if (!match) {
    return null;
  }
  const size = Number(match[2]);
  return { value: match[1] ? -size : size, suffix: match[3] ?? "" };
}

/** Signed and short, with a true minus: "+2", "−1". */
export function changeWord(change: number): string {
  return `${change > 0 ? "+" : "−"}${Math.abs(change)}`;
}

/** How long the change stays beside the number (its fade, component-foundation.css). */
export const CHANGE_FOR_MS = 1600;

/** The motion tokens, read once from foundations.css. */
function timing(): { duration: number; easing: string } {
  const root = window.getComputedStyle(document.documentElement);
  const duration = Number.parseFloat(
    root.getPropertyValue("--duration-settle"),
  );
  const easing = root.getPropertyValue("--ease-snap").trim();
  return {
    duration: Number.isFinite(duration) ? duration : 220,
    easing: easing || "ease-out",
  };
}

export function RollingNumber({
  text,
  of = null,
}: {
  /** The number as the page writes it: "12", "45%", or "–" for none. */
  text: string;
  /** What the number is of right now (the week the clock is on). */
  of?: string | null;
}) {
  const read = readNumber(text);
  const last = useRef<{ value: number | null; of: string | null } | null>(null);
  const [change, setChange] = useState<{ id: number; by: number } | null>(null);
  const [spin, setSpin] = useState<{ duration: number; easing: string }>();
  useEffect(() => {
    setSpin(timing());
  }, []);
  const value = read?.value ?? null;
  useEffect(() => {
    const before = last.current;
    last.current = { value, of };
    if (
      before &&
      before.of === of &&
      before.value !== null &&
      value !== null &&
      value !== before.value
    ) {
      setChange({ id: Date.now(), by: value - before.value });
    }
  }, [value, of]);
  useEffect(() => {
    if (!change) {
      return undefined;
    }
    const timer = window.setTimeout(() => setChange(null), CHANGE_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [change]);

  if (!read) {
    return <>{text}</>;
  }
  return (
    <span data-slot="rolling-number">
      {/* The number as text, for assistive tech and for find-in-page; the
          rolling digits beside it are drawn in a shadow root and only seen. */}
      <span className="sr-only">{text}</span>
      <NumberFlow
        aria-hidden="true"
        value={read.value}
        suffix={read.suffix || undefined}
        format={{ maximumFractionDigits: 1, useGrouping: true }}
        {...(spin
          ? {
              transformTiming: spin,
              spinTiming: spin,
              opacityTiming: { duration: spin.duration, easing: "ease-out" },
            }
          : {})}
      />
      {change ? (
        <span key={change.id} data-slot="rolling-change" aria-hidden="true">
          {changeWord(change.by)}
        </span>
      ) : null}
    </span>
  );
}
