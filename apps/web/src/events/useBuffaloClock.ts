"use client";

import { useEffect, useState } from "react";

import { type BuffaloClock, readBuffaloClock } from "./week";

/**
 * The reader's Buffalo clock, ticking each minute. Null until mounted, so a
 * cached page renders as built and then moves to the reader's own day.
 */
export function useBuffaloClock(): BuffaloClock | null {
  const [now, setNow] = useState<BuffaloClock | null>(null);
  useEffect(() => {
    const tick = () => setNow(readBuffaloClock());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
