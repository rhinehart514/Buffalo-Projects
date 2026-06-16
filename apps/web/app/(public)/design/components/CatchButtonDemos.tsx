"use client";

/**
 * /design — CatchButton, the single canonical send control, rendered live.
 *
 * The signature "catch" gesture promoted out of LandingComposer so the landing
 * composer, DropField, and any future send surface share ONE control. The bar
 * judges this on render: click the live tiles to fire the confirm beat (the
 * glyph morphs arrow → check and exactly one rationed-blue ring blooms, then
 * settles — never a loop). Disabled is an honest mute; loading pauses the beat.
 */

import { useState, type ReactNode } from "react";

import { CatchButton } from "@/components/ui-next";

/** A tile that wires a real commit counter so the confirm beat is live. */
function CatchTile({
  label,
  children,
}: {
  label: string;
  children: (caughtKey: number, fire: () => void) => ReactNode;
}) {
  const [caught, setCaught] = useState(0);
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-border bg-card p-6">
      <div className="flex min-h-[3rem] items-center justify-center">
        {children(caught, () => setCaught((n) => n + 1))}
      </div>
      <p className="text-center text-[12px] leading-5 text-foreground-secondary">
        {label}
      </p>
    </div>
  );
}

export function CatchButtonDemos() {
  return (
    <div className="space-y-6">
      <p className="max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
        The signature send. One control, two shapes from the same morph + ring +
        disabled register: the circular milled disc (no label) and a worded pill
        (with a label, e.g. DropField&apos;s &ldquo;Add&rdquo;). The confirm
        beat is driven by{" "}
        <code className="font-mono text-[11px]">caughtKey</code> — click an
        enabled tile to bump it and watch the arrow flip to a check as one blue
        ring blooms and settles. Blue stays rationed to real catches.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <CatchTile label="Circular signature send — click to catch">
          {(caught, fire) => (
            <CatchButton
              caughtKey={caught}
              onClick={fire}
              ariaLabel="Catch (demo)"
            />
          )}
        </CatchTile>

        <CatchTile label="Worded pill — same morph + ring">
          {(caught, fire) => (
            <CatchButton
              caughtKey={caught}
              onClick={fire}
              label="Add"
              ariaLabel="Add (demo)"
            />
          )}
        </CatchTile>

        <CatchTile label="Disabled — honest mute, not a grey box">
          {() => <CatchButton enabled={false} ariaLabel="Catch (disabled)" />}
        </CatchTile>

        <CatchTile label="Disabled pill">
          {() => (
            <CatchButton
              enabled={false}
              label="Add"
              ariaLabel="Add (disabled)"
            />
          )}
        </CatchTile>

        <CatchTile label="Loading — pauses the confirm beat semantics">
          {(caught, fire) => (
            <CatchButton
              caughtKey={caught}
              onClick={fire}
              isLoading
              ariaLabel="Catch (loading)"
            />
          )}
        </CatchTile>
      </div>
    </div>
  );
}
