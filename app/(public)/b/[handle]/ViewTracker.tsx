"use client";

import { useEffect } from "react";

import { useAuthStore } from "@/stores/authStore";

export function ViewTracker({ handle }: { handle: string }) {
  const { user, builderMode } = useAuthStore();

  useEffect(() => {
    // Fire and forget — don't block rendering
    fetch("/api/analytics/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handle,
        referrer: document.referrer || null,
        // Include viewer info if authenticated
        viewerId: user?.uid || null,
        viewerName: user?.displayName || null,
        // builderMode indicates user type: 'solo', 'cohort', 'mentor', or null
        // Treat null/undefined as potential operator/employer
        viewerRole: builderMode || null,
        viewerAvatarUrl: user?.photoURL || null,
      }),
    }).catch(() => {
      /* analytics fire-and-forget */
    });
  }, [handle, user, builderMode]);

  return null; // Renders nothing
}
