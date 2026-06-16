"use client";

/**
 * RecordModeToggle — the one object-level control that proves the inside is the
 * page you send.
 *
 * IA floor 1.3: the surface you tend IS the page you send, flipped by a mode,
 * not a separate address. This segmented control switches the record between
 * TEND (you edit it) and PREVIEW (how a stranger sees it). It is a proper
 * radiogroup with roving tabindex + arrow-key support — not two loose buttons —
 * and announces the change to assistive tech via a visually-hidden aria-live.
 *
 * Settings + the public link are demoted to secondary controls in the identity
 * bar; this toggle is the primary one.
 */

import { useCallback, useRef, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

export type RecordMode = "tend" | "preview";

const MODES: { value: RecordMode; label: string }[] = [
  { value: "tend", label: "Tend" },
  { value: "preview", label: "Preview" },
];

export function RecordModeToggle({
  mode,
  onChange,
}: {
  mode: RecordMode;
  onChange: (mode: RecordMode) => void;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = useCallback(
    (event: KeyboardEvent, index: number) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
        return;
      }
      event.preventDefault();
      const dir = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = (index + dir + MODES.length) % MODES.length;
      const nextMode = MODES[nextIndex]!.value;
      onChange(nextMode);
      refs.current[nextIndex]?.focus();
    },
    [onChange],
  );

  return (
    <>
      <div
        role="radiogroup"
        aria-label="Record mode"
        className="inline-flex items-center gap-1 rounded-control border border-border p-1"
      >
        {MODES.map((m, i) => {
          const selected = mode === m.value;
          return (
            <button
              key={m.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(m.value)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "rounded-overlay px-3 py-1 text-[12px] font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/55 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                selected
                  ? "bg-muted text-foreground"
                  : "text-foreground-secondary hover:text-foreground",
              )}
            >
              {m.label}
            </button>
          );
        })}
      </div>
      <span aria-live="polite" className="sr-only">
        {mode === "tend"
          ? "Editing your record"
          : "Previewing your public record"}
      </span>
    </>
  );
}
