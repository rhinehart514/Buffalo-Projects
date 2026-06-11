"use client";

/**
 * TimelineReplayButton — replays the record's construction.
 *
 * The timeline is server-rendered newest-first; each card carries its
 * chronological rank in `--replay-order`. Activating replay toggles
 * `data-replaying` on the #journey section, and CSS staggers the cards
 * back in oldest-first — the record visibly rebuilds itself in the order
 * the work actually happened. No data refetch, no fake activity: the
 * animation runs once over real, already-rendered content.
 */

import { RotateCcw } from "lucide-react";
import { useCallback, useRef } from "react";

import { Button } from "@/components/ui-next";

interface TimelineReplayButtonProps {
  /** Number of replay items — sets the stagger so a long record still finishes in ~3s. */
  itemCount: number;
}

export function TimelineReplayButton({ itemCount }: TimelineReplayButtonProps) {
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const replay = useCallback(() => {
    const journey = document.getElementById("journey");
    if (!journey || itemCount === 0) {
      return;
    }
    // Bounded run: stagger shrinks as the record grows (60–180ms per item).
    const stagger = Math.min(180, Math.max(60, Math.round(2400 / itemCount)));
    journey.style.setProperty("--replay-stagger", `${stagger}ms`);

    // Restart cleanly if replay is already running: drop the attribute,
    // force a reflow so the animations reset, then re-arm.
    journey.removeAttribute("data-replaying");
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    journey.offsetWidth;
    journey.setAttribute("data-replaying", "");

    if (clearTimer.current) {
      clearTimeout(clearTimer.current);
    }
    const total = stagger * itemCount + 400;
    clearTimer.current = setTimeout(() => {
      journey.removeAttribute("data-replaying");
    }, total);
  }, [itemCount]);

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={replay}
      leftIcon={<RotateCcw aria-hidden />}
    >
      Replay
    </Button>
  );
}
