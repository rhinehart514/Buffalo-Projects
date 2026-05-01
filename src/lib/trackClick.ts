/**
 * Track a click event (demo or github) for analytics.
 * Fire-and-forget, does not throw.
 */
export function trackClick(params: {
  type: "demo" | "github";
  handle: string;
  projectId?: string;
  projectTitle?: string;
  targetUrl?: string;
}): void {
  fetch("/api/analytics/clicks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  }).catch(() => {
    // Silently fail — analytics should never block UX
  });
}
