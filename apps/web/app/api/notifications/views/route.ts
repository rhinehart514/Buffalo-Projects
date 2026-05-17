import { NextResponse } from "next/server";

import {
  generateViewNotificationEmail,
  viewNotificationSubject,
} from "@/lib/viewNotificationEmail";
import type { ViewNotificationData } from "@/lib/viewNotificationEmail";
import { adminDb } from "@/services/firebaseAdmin";
import { isEmailConfigured, getEmailConfig, getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

/**
 * POST /api/notifications/views — Send weekly view notification emails
 *
 * Auth: CRON_SECRET via Authorization Bearer header.
 * Queries page_views for last 7 days, notifies builders with 3+ views.
 */
export async function POST(request: Request) {
  const authorized = isAuthorizedCron(request);
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Query page views from the last 7 days
    const viewsSnap = await adminDb
      .collection("page_views")
      .where("timestamp", ">=", sevenDaysAgo)
      .get();

    if (viewsSnap.empty) {
      return NextResponse.json({
        notified: 0,
        skipped: 0,
        total: 0,
      });
    }

    // Group views by handle
    const viewsByHandle = new Map<
      string,
      { count: number; referrers: Record<string, number> }
    >();

    for (const doc of viewsSnap.docs) {
      const data = doc.data() as {
        handle?: string;
        referrer?: string;
      };
      if (!data.handle) {
        continue;
      }

      const entry = viewsByHandle.get(data.handle) || {
        count: 0,
        referrers: {},
      };
      entry.count++;
      if (data.referrer) {
        entry.referrers[data.referrer] =
          (entry.referrers[data.referrer] || 0) + 1;
      }
      viewsByHandle.set(data.handle, entry);
    }

    // Filter to builders with 3+ views
    const qualifiedHandles = Array.from(viewsByHandle.entries()).filter(
      ([, v]) => v.count >= 3,
    );

    const siteUrl = getSiteUrl();
    const emailConfigured = isEmailConfigured();
    const config = emailConfigured ? getEmailConfig() : null;

    let notified = 0;
    let skipped = 0;

    for (const [handle, views] of qualifiedHandles) {
      // Look up builder by handle
      const builderSnap = await adminDb
        .collection("builders")
        .where("handle", "==", handle)
        .limit(1)
        .get();

      if (builderSnap.empty) {
        skipped++;
        continue;
      }

      const builderDoc = builderSnap.docs[0]!;
      const builder = builderDoc.data() as {
        name?: string;
        handle?: string;
        email?: string;
        emailNotifications?: boolean;
      };

      if (!builder.name || !builder.email) {
        skipped++;
        continue;
      }

      if (builder.emailNotifications === false) {
        skipped++;
        continue;
      }

      const notificationData: ViewNotificationData = {
        viewCount: views.count,
        topReferrers: views.referrers,
      };

      const html = generateViewNotificationEmail(
        notificationData,
        { name: builder.name, handle },
        siteUrl,
      );

      if (emailConfigured && config?.provider === "resend") {
        try {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${config.apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: `${config.fromName} <${config.fromEmail}>`,
              to: [builder.email],
              subject: viewNotificationSubject(views.count),
              html,
            }),
          });

          if (response.ok) {
            notified++;
          } else {
            const detail = await response.text();
            logger.error(
              `[ViewNotify] Failed to send to ${builder.email}: ${detail}`,
            );
            skipped++;
          }
        } catch (err) {
          logger.error(
            `[ViewNotify] Error sending to ${builder.email}:`,
            err instanceof Error ? err.message : "Unknown error",
          );
          skipped++;
        }
      } else {
        logger.warn(
          `[ViewNotify] Would send to ${builder.email} (${builder.name}): ${views.count} views`,
        );
        notified++;
      }

      // Rate limit: 100ms between sends to avoid Resend throttling
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    return NextResponse.json({
      notified,
      skipped,
      total: qualifiedHandles.length,
    });
  } catch (err) {
    logger.error("Error sending view notifications:", err);
    return NextResponse.json(
      { error: "Failed to send view notifications" },
      { status: 500 },
    );
  }
}

function isAuthorizedCron(request: Request): boolean {
  const cronSecret = process.env["CRON_SECRET"];
  const authHeader = request.headers.get("authorization");
  return Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
}
