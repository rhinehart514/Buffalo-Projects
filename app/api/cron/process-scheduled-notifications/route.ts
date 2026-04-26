import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { processScheduledNotifications } from "@/services/outboundNotificationService";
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

    return NextResponse.json({
      ok: true,
      stats,
    });
  } catch (err) {
    logger.error("scheduled notification processing failed", err);
    return NextResponse.json(
      { error: "Processing failed", code: "SCHEDULED_NOTIFICATION_FAILED" },
      { status: 500 },
    );
  }
}

export const GET = POST;
