import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { processScheduledNotifications } from "@/services/outboundNotificationService";
import { systemLogger } from "@/services/systemLogger";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/process-scheduled-notifications
 *
 * Processes notifications that were scheduled for later delivery
 * (e.g., due to quiet hours). Runs every 10 minutes.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const stats = await processScheduledNotifications();

    systemLogger.cron(
      "info",
      "process-scheduled-notifications completed",
      stats,
    );

    return NextResponse.json({
      ok: true,
      stats,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error("scheduled notification processing failed", err);
    systemLogger.cron("error", "process-scheduled-notifications failed", {
      error: message,
    });
    return NextResponse.json(
      { error: "Processing failed", code: "SCHEDULED_NOTIFICATION_FAILED" },
      { status: 500 },
    );
  }
}

export const GET = POST;
