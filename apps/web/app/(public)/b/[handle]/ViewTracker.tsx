"use client";

import { useEffect } from "react";

import { useAuthStore } from "@/stores/authStore";

export function ViewTracker({
  handle,
  projectId,
}: {
  handle: string;
  projectId?: string;
}) {
  const { user, builderMode } = useAuthStore();

  useEffect(() => {
    // Fire and forget — don't block rendering
    fetch("/api/analytics/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handle,
        projectId: projectId ?? null,
        referrer: document.referrer || null,
        campaignId: new URLSearchParams(window.location.search).get(
          "bp_campaign",
        ),
        channel: new URLSearchParams(window.location.search).get("bp_channel"),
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
  }, [handle, projectId, user, builderMode]);

  return null; // Renders nothing
}
