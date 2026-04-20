import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { draftComm } from "@/services/agents/operatorAgent";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/operator-comms
 *
 * Scheduled draft generation for weekly comms.
 * Per docs/specs/backend/08-operator-agent.md:
 * - Monday 08:00 ET: generate weekKickoff
 * - Wednesday 12:00 ET: generate midWeekCheckin (weeks 1-4)
 * - Week 5 T-7d, T-3d, T-1d: generate demoReminder
 *
 * Configured in vercel.json to run at appropriate times.
 * All drafts land in queue; nothing auto-sends.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const dayOfWeek = now.getUTCDay(); // 0 = Sunday
  const hourUTC = now.getUTCHours();

  // Convert to ET (UTC-5 or UTC-4 for DST)
  // Simplified: assume EST (UTC-5)
  const hourET = (hourUTC - 5 + 24) % 24;

  // Determine which comm type to generate
  let commKind: "weekKickoff" | "midWeekCheckin" | "demoReminder" | null = null;

  // Monday 08:00 ET
  if (dayOfWeek === 1 && hourET >= 8 && hourET < 9) {
    commKind = "weekKickoff";
  }
  // Wednesday 12:00 ET
  else if (dayOfWeek === 3 && hourET >= 12 && hourET < 13) {
    commKind = "midWeekCheckin";
  }
  // Demo reminders run daily but we only create for applicable cohorts
  else if (hourET >= 9 && hourET < 10) {
    commKind = "demoReminder";
  }

  if (!commKind) {
    return NextResponse.json({
      ok: true,
      message: "Not a scheduled comm time",
      generated: 0,
    });
  }

  // Find all active cohorts
  const cohortsSnap = await adminDb
    .collection("cohorts")
    .where("status", "==", "active")
    .get();

  const results: Array<{
    cohortId: string;
    kind: string;
    success: boolean;
    error?: string;
  }> = [];

  for (const cohortDoc of cohortsSnap.docs) {
    const cohortData = cohortDoc.data() as Record<string, unknown>;
    const chapterId = cohortData["chapterId"] as string;
    const cohortId = cohortDoc.id;

    // Calculate current week
    const startDateField = cohortData["startDate"] as
      | { toDate?: () => Date }
      | Date
      | undefined;
    const startDate =
      startDateField instanceof Date
        ? startDateField
        : (startDateField?.toDate?.() ?? new Date());
    const weeks = (cohortData["weeks"] as number) ?? 5;
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const elapsed = Date.now() - startDate.getTime();
    const currentWeek = Math.min(Math.floor(elapsed / weekMs) + 1, weeks);

    // Skip midWeekCheckin for weeks > 4
    if (commKind === "midWeekCheckin" && currentWeek > 4) {
      continue;
    }

    // For demoReminder, check if we're in the right window
    if (commKind === "demoReminder") {
      const endDateField = cohortData["endDate"] as
        | { toDate?: () => Date }
        | Date
        | undefined;
      const endDate =
        endDateField instanceof Date
          ? endDateField
          : (endDateField?.toDate?.() ?? new Date());
      const daysUntilDemo = Math.ceil(
        (endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
      );

      // Only generate for T-7, T-3, T-1
      if (daysUntilDemo !== 7 && daysUntilDemo !== 3 && daysUntilDemo !== 1) {
        continue;
      }
    }

    // Check if we already have a pending comm of this type for this week
    const existingSnap = await adminDb
      .collection("cohorts")
      .doc(cohortId)
      .collection("comms")
      .where("kind", "==", commKind)
      .where("status", "in", ["pending", "approved", "sent"])
      .orderBy("createdAt", "desc")
      .limit(1)
      .get();

    if (!existingSnap.empty) {
      const existingData = existingSnap.docs[0]!.data() as Record<
        string,
        unknown
      >;
      const createdAt = (
        existingData["createdAt"] as { toDate: () => Date }
      ).toDate();
      const daysSinceCreated = Math.floor(
        (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24),
      );

      // Skip if we created one recently (within 2 days for weekly, same day for demo)
      const skipThreshold = commKind === "demoReminder" ? 0 : 2;
      if (daysSinceCreated <= skipThreshold) {
        continue;
      }
    }

    try {
      await draftComm(cohortId, chapterId, "cron", {
        kind: commKind,
        week: currentWeek,
      });

      results.push({ cohortId, kind: commKind, success: true });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      logger.error("Cron comm draft failed", {
        cohortId,
        kind: commKind,
        error: errorMsg,
      });
      results.push({
        cohortId,
        kind: commKind,
        success: false,
        error: errorMsg,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    kind: commKind,
    generated: results.filter((r) => r.success).length,
    failed: results.filter((r) => !r.success).length,
    results,
  });
}

// Allow GET for Vercel cron trigger
export const GET = POST;
