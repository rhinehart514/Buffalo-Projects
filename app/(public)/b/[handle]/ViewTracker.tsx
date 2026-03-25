"use client";

import { useEffect } from "react";

export function ViewTracker({ handle }: { handle: string }) {
  useEffect(() => {
    // Fire and forget — don't block rendering
    fetch("/api/analytics/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handle,
        referrer: document.referrer || null,
      }),
    }).catch(() => {
      /* analytics fire-and-forget */
    });
  }, [handle]);

  return null; // Renders nothing
}
