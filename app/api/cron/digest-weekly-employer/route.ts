import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { sendDigestEmail } from "@/services/outboundNotificationService";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/digest-weekly-employer
 * Runs Monday 09:00 ET. Sends weekly digest to employer partners.
 *
 * Content includes:
 * - New matches against saved searches
 * - Newly-graduated alumni
 * - Upcoming demo days
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stats = { processed: 0, sent: 0, skipped: 0, failed: 0 };

  try {
    // Get employer organizations with active agreements
    const agreementsSnap = await adminDb
      .collection("partnerAgreements")
      .where("type", "==", "employer-recruiting")
      .where("stage", "==", "active")
      .get();

    const partnerIds = new Set(
      agreementsSnap.docs.map((d) => d.data()["partnerId"] as string),
    );

    for (const partnerId of partnerIds) {
      stats.processed++;

      // Get organization details
      const orgSnap = await adminDb
        .collection("organizations")
        .doc(partnerId)
        .get();
      const org = orgSnap.data();
      if (!org?.["contactEmail"]) {
        stats.skipped++;
        continue;
      }

      // Get newly-graduated alumni this week
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);

      const newAlumniSnap = await adminDb
        .collection("builders")
        .where("mode", "==", "alumni")
        .where("lastActiveAt", ">=", weekAgo)
        .where("openTo", "array-contains", "hiring")
        .limit(10)
        .get();
      const newAlumni = newAlumniSnap.docs.map((d) => {
        const data = d.data();
        return {
          name: data["name"] as string,
          handle: data["handle"] as string,
          oneLiner: data["oneLiner"] as string | undefined,
        };
      });

      // Get upcoming demo days
      const upcomingDemoSnap = await adminDb
        .collection("cohorts")
        .where("status", "==", "active")
        .get();
      interface CohortWithDemo {
        name: string;
        demoDay: { scheduledAt: unknown };
      }
      const upcomingDemos = upcomingDemoSnap.docs
        .map((d) => d.data())
        .filter((c): c is CohortWithDemo => {
          const demoDay = c["demoDay"] as { scheduledAt?: unknown } | undefined;
          return Boolean(demoDay?.scheduledAt);
        })
        .slice(0, 3);

      // Skip if nothing to report
      if (newAlumni.length === 0 && upcomingDemos.length === 0) {
        stats.skipped++;
        continue;
      }

      try {
        // Send to each member of the org
        for (const memberUid of (org["memberUids"] as string[]) || []) {
          const result = await sendDigestEmail(
            memberUid,
            "digest.weeklyEmployer",
            {
              orgName: org["name"],
              newAlumniCount: newAlumni.length,
              newAlumni,
              upcomingDemoCount: upcomingDemos.length,
              upcomingDemos: upcomingDemos.map((c) => ({
                cohortName: c.name,
                demoDate: c.demoDay.scheduledAt,
              })),
              weekOf: new Date().toISOString().split("T")[0],
            },
          );

          if (result.queued > 0) {
            stats.sent++;
          }
        }
      } catch (err) {
        logger.error("employer digest send failed", { partnerId, error: err });
        stats.failed++;
      }
    }

    return NextResponse.json({ ok: true, stats });
  } catch (err) {
    logger.error("employer digest cron failed", err);
    return NextResponse.json(
      { error: "Digest cron failed", code: "DIGEST_CRON_FAILED" },
      { status: 500 },
    );
  }
}

export const GET = POST;
