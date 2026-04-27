import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder, updateBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import type { Cohort } from "@/types/accelerator";
import { logger } from "@/utils/logger";

interface JoinBody {
  cohortId?: string;
}

const MAX_COHORT_SIZE = 200;

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    if (builder.cohortId) {
      return NextResponse.json(
        { error: "Already in a cohort", cohortId: builder.cohortId },
        { status: 409 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as JoinBody;

    // Look up cohort: explicit ID or active cohort.
    let cohortDoc: DocumentSnapshot | null = null;
    if (body.cohortId) {
      const snap = await adminDb.collection("cohorts").doc(body.cohortId).get();
      if (!snap.exists) {
        return NextResponse.json(
          { error: "Cohort not found" },
          { status: 404 },
        );
      }
      cohortDoc = snap;
    } else {
      const activeSnap = await adminDb
        .collection("cohorts")
        .where("status", "==", "active")
        .limit(1)
        .get();
      if (activeSnap.empty) {
        // Fall back to upcoming cohort.
        const upcomingSnap = await adminDb
          .collection("cohorts")
          .where("status", "==", "upcoming")
          .limit(1)
          .get();
        if (upcomingSnap.empty) {
          return NextResponse.json(
            { error: "No active cohort" },
            { status: 404 },
          );
        }
        cohortDoc = upcomingSnap.docs[0]!;
      } else {
        cohortDoc = activeSnap.docs[0]!;
      }
    }

    const cohort = { id: cohortDoc.id, ...cohortDoc.data() } as Cohort;
    const builderIds = cohort.builderIds ?? [];

    if (builderIds.length >= MAX_COHORT_SIZE) {
      return NextResponse.json({ error: "Cohort is full" }, { status: 409 });
    }

    if (builderIds.includes(decoded.uid)) {
      return NextResponse.json(
        { error: "Already in this cohort", cohortId: cohort.id },
        { status: 409 },
      );
    }

    const joinedAt = new Date();

    // Add member doc to subcollection.
    await adminDb
      .collection("cohorts")
      .doc(cohort.id)
      .collection("members")
      .doc(decoded.uid)
      .set({
        builderId: decoded.uid,
        name: builder.name,
        handle: builder.handle,
        track: builder.track,
        joinedAt: FieldValue.serverTimestamp(),
      });

    // Add UID to denormalized builderIds.
    await adminDb
      .collection("cohorts")
      .doc(cohort.id)
      .update({
        builderIds: FieldValue.arrayUnion(decoded.uid),
      });

    // Update builder.
    await updateBuilder(decoded.uid, {
      cohortId: cohort.id,
      mode: "cohort",
      cohort: cohort.slug,
    });

    return NextResponse.json({
      ok: true,
      cohortId: cohort.id,
      joinedAt: joinedAt.toISOString(),
    });
  } catch (err) {
    logger.error("Error joining cohort:", err);
    return NextResponse.json(
      { error: "Failed to join cohort" },
      { status: 500 },
    );
  }
}
