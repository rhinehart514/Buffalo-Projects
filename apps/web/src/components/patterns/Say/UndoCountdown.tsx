"use client";

import { useEffect, useState } from "react";

function secondsLeft(until: number) {
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

/**
 * The seconds left to undo, counted down on the toast itself. When it reaches
 * zero the toast goes, so the number shown is the time there really is.
 */
export function UndoCountdown({
  until,
  onDone,
}: {
  until: number;
  onDone: () => void;
}) {
  const [left, setLeft] = useState(() => secondsLeft(until));
  useEffect(() => {
    const tick = window.setInterval(() => {
      const next = secondsLeft(until);
      setLeft(next);
      if (next === 0) {
        window.clearInterval(tick);
        onDone();
      }
    }, 250);
    return () => window.clearInterval(tick);
  }, [until, onDone]);
  return <span className="tabular-nums">{`Undo for ${left}s`}</span>;
}
