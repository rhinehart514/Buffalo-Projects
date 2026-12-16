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

import NumberFlow, { useIsSupported } from "@number-flow/react";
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
  // Where the digits can't roll (no CSS support, the server, a test DOM), the
  // number is plain text, and the same text the server sent.
  const rolls = useIsSupported();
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
      <span data-slot="rolling-text" className={rolls ? "sr-only" : undefined}>
        {text}
      </span>
      {rolls ? (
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
      ) : null}
      {change ? (
        <span key={change.id} data-slot="rolling-change" aria-hidden="true">
          {changeWord(change.by)}
        </span>
      ) : null}
    </span>
  );
}

/** The event a pressed filter sends with the count it is about to show. */
export const COUNT_EVENT = "bp:count";

/** What each remembered count last showed, across a move between pages. */
const shown = new Map<string, number>();

/** The event a pressed filter sends when the page's other counts change. */
export const FIGURES_EVENT = "bp:figures";

/** A page's other counts, each under the memory its `RollingCount` uses. */
export type CountFigures = ReadonlyArray<
  readonly [memory: string, figure: number]
>;

/** The other counts the last pressed filter announced, by memory. */
const announced = new Map<string, number>();

/**
 * Says the count a list is about to have, before the list arrives: a
 * `RollingCount` that listens rolls to it at once. `figures` are the page's
 * other counts for that list, keyed by each `RollingCount`'s memory, so every
 * number in the bar moves together and none says the list it left.
 */
export function announceCount(value: number, figures?: CountFigures) {
  window.dispatchEvent(new CustomEvent(COUNT_EVENT, { detail: value }));
  if (figures) {
    announced.clear();
    for (const [memory, figure] of figures) {
      announced.set(memory, figure);
    }
    window.dispatchEvent(new Event(FIGURES_EVENT));
  }
}

/**
 * RollingCount - a page's count that rolls from what the last page showed
 * to what this one shows, so narrowing a list reads as one number changing
 * rather than a new page. It remembers by `memory` for as long as the tab
 * stays on the site; the first page of a visit shows its number still. With
 * `listen`, it also rolls the moment a filter announces its count.
 */
export function RollingCount({
  value,
  memory,
  listen = false,
  suffix = "",
}: {
  value: number;
  /** Which count this is, the same on every page it appears ("jobs-open"). */
  memory: string;
  listen?: boolean;
  /** "%" for a share. */
  suffix?: "" | "%";
}) {
  // A page reached by a move mounts showing what the last page showed, then
  // rolls. A first load has nothing remembered, so it matches the server.
  const [now, setNow] = useState(() => shown.get(memory) ?? value);
  useEffect(() => {
    shown.set(memory, value);
    setNow(value);
  }, [memory, value]);
  useEffect(() => {
    if (!listen) {
      return undefined;
    }
    const onCount = (event: Event) => {
      if (event instanceof CustomEvent && Number.isFinite(event.detail)) {
        setNow(Number(event.detail));
      }
    };
    window.addEventListener(COUNT_EVENT, onCount);
    return () => window.removeEventListener(COUNT_EVENT, onCount);
  }, [listen]);
  // A filter that names this count rolls it too, listening or not.
  useEffect(() => {
    const onFigures = () => {
      const figure = announced.get(memory);
      if (figure !== undefined && Number.isFinite(figure)) {
        setNow(figure);
      }
    };
    window.addEventListener(FIGURES_EVENT, onFigures);
    return () => window.removeEventListener(FIGURES_EVENT, onFigures);
  }, [memory]);
  // Each new number answers a new question, so no "+2" beside it.
  return <RollingNumber text={`${now}${suffix}`} of={String(now)} />;
}
