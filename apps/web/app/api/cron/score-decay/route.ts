import { NextResponse } from "next/server";

import { sendScoreDecayEmail } from "@/lib/scoreDecayEmail";
import { adminDb } from "@/services/firebaseAdmin";
import { computeScores } from "@/services/scoring";
import type {
  Builder,
  Project,
  Milestone,
  Vouch,
  WorkEntry,
} from "@/types/accelerator";
import { logger } from "@/utils/logger";

const DAY_MS = 86_400_000;
const DECAY_THRESHOLD = 10; // Score drop must exceed this to notify
const MIN_DAYS_BETWEEN_NOTIFICATIONS = 7;
const INACTIVITY_DAYS = 14;

function toDate(value: unknown): Date {
  if (value instanceof Date) {
    return value;
  }
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  return new Date(value as string | number | Date);
}

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env["CRON_SECRET"];

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const inactivityCutoff = new Date(now - INACTIVITY_DAYS * DAY_MS);
  const notificationCooldown = new Date(
    now - MIN_DAYS_BETWEEN_NOTIFICATIONS * DAY_MS,
  );

  // Find builders with no recent activity
  const buildersSnap = await adminDb
    .collection("builders")
    .where("lastActiveAt", "<", inactivityCutoff)
    .get();

  let processed = 0;
  let notified = 0;
  let skipped = 0;

  for (const doc of buildersSnap.docs) {
    const builder = { uid: doc.id, ...doc.data() } as Builder;
    processed++;

    // Skip if already notified recently
    const scoreDecayedAt = builder.scoreDecayedAt
      ? toDate(builder.scoreDecayedAt)
      : null;

    if (scoreDecayedAt && scoreDecayedAt > notificationCooldown) {
      skipped++;
      continue;
    }

    // Fetch data for scoring
    const [projectsSnap, milestonesSnap, vouchesSnap, workEntriesSnap] =
      await Promise.all([
        adminDb.collection("builders").doc(doc.id).collection("projects").get(),
        adminDb
          .collection("builders")
          .doc(doc.id)
          .collection("milestones")
          .get(),
        adminDb.collection("vouches").where("builderId", "==", doc.id).get(),
        adminDb
          .collection("builders")
          .doc(doc.id)
          .collection("workEntries")
          .orderBy("occurredAt", "desc")
          .limit(200)
          .get(),
      ]);

    const projects = projectsSnap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as Project,
    );
    const milestones = milestonesSnap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as Milestone,
    );
    const vouches = vouchesSnap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as Vouch,
    );
    const workEntries = workEntriesSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        ...data,
        occurredAt: toDate(data["occurredAt"]),
        createdAt: toDate(data["createdAt"]),
      } as WorkEntry;
    });

    // Compute current score
    const { scores } = computeScores({
      builder,
      projects,
      milestones,
      vouches,
      workEntries,
    });

    const cachedScore = (builder as Builder & { cachedStandoutScore?: number })
      .cachedStandoutScore;
    const scoreDrop = cachedScore ? cachedScore - scores.standout : 0;

    // Check if score dropped significantly
    if (cachedScore && scoreDrop > DECAY_THRESHOLD) {
      // Calculate days since last activity
      const lastActiveAt = builder.lastActiveAt
        ? toDate(builder.lastActiveAt)
        : null;
      const daysSinceActive = lastActiveAt
        ? Math.floor((now - lastActiveAt.getTime()) / DAY_MS)
        : 0;

      // Send email
      try {
        await sendScoreDecayEmail({
          to: builder.email,
          name: builder.name,
          handle: builder.handle,
          previousScore: cachedScore,
          currentScore: scores.standout,
          daysSinceActive,
        });

        // Update builder with scoreDecayedAt
        await adminDb.collection("builders").doc(doc.id).update({
          scoreDecayedAt: new Date(),
          cachedStandoutScore: scores.standout,
        });

        notified++;
        logger.info(`Score decay notification sent to ${builder.email}`);
      } catch (err) {
        logger.error(`Failed to send decay email to ${builder.email}:`, err);
      }
    } else {
      // Update cached score without notification
      await adminDb.collection("builders").doc(doc.id).update({
        cachedStandoutScore: scores.standout,
      });
    }
  }

  return NextResponse.json({
    success: true,
    processed,
    notified,
    skipped,
  });
}
