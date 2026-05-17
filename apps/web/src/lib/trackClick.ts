/**
 * Track a click event (demo or github) for analytics.
 * Fire-and-forget, does not throw.
 */
export function trackClick(params: {
  type: "demo" | "github" | "supporting" | "contact" | "share";
  handle: string;
  projectId?: string;
  launchId?: string;
  campaignId?: string;
  channel?: string;
  projectTitle?: string;
  targetUrl?: string;
}): void {
  const searchParams =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : null;

  fetch("/api/analytics/clicks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...params,
      campaignId: params.campaignId ?? searchParams?.get("bp_campaign"),
      channel: params.channel ?? searchParams?.get("bp_channel"),
    }),
  }).catch(() => {
    // Silently fail — analytics should never block UX
  });
}
