// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OBSERVABILITY SERVICE
// Server-side event capture for PostHog. No-op when POSTHOG_SERVER_KEY
// is not set — safe to call from anywhere without a guard.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { logger } from "@/utils/logger";

export type EvidenceEvent =
  | "evidence.webhook.received"
  | "evidence.webhook.skipped"
  | "evidence.milestone.drafted"
  | "evidence.sync.failed"
  | "evidence.source.connected"
  | "evidence.source.disconnected";

interface CaptureOpts {
  event: EvidenceEvent;
  distinctId?: string;
  properties?: Record<string, unknown>;
}

function getPostHogConfig(): { key: string; host: string } | null {
  const key = process.env["POSTHOG_SERVER_KEY"];
  if (!key) {
    return null;
  }
  const host =
    process.env["POSTHOG_HOST"] ||
    process.env["NEXT_PUBLIC_POSTHOG_HOST"] ||
    "https://app.posthog.com";
  return { key, host };
}

/**
 * Fire-and-forget event capture. Never throws — failures are logged only.
 */
export async function capture(opts: CaptureOpts): Promise<void> {
  const cfg = getPostHogConfig();
  if (!cfg) {
    return;
  }
  try {
    await fetch(`${cfg.host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: cfg.key,
        event: opts.event,
        distinct_id: opts.distinctId ?? "server",
        properties: {
          ...opts.properties,
          $lib: "buffalo-projects-server",
        },
        timestamp: new Date().toISOString(),
      }),
      // Don't block the caller — PostHog's /capture is fast but not sub-ms.
      keepalive: true,
    });
  } catch (err) {
    logger.warn("posthog capture failed", err);
  }
}
