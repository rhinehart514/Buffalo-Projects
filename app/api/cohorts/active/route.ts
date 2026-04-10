import { NextResponse } from "next/server";

import { adminDb } from "@/services/firebaseAdmin";
import type { Cohort, CohortStatus } from "@/types/accelerator";

/**
 * GET /api/cohorts/active
 * Returns the first upcoming or active cohort, if one exists.
 * No auth required -- used by the dashboard CTA to decide what to show.
 */
export async function GET() {
  try {
    // Check for "active" first (higher priority), then "upcoming"
    const statuses: CohortStatus[] = ["active", "upcoming"];

    for (const status of statuses) {
      const snap = await adminDb
        .collection("cohorts")
        .where("status", "==", status)
        .orderBy("startDate", "asc")
        .limit(1)
        .get();

      if (!snap.empty) {
        const doc = snap.docs[0]!;
        const data = doc.data();
        const cohort: Pick<Cohort, "id" | "name" | "status"> = {
          id: doc.id,
          name: data["name"] as string,
          status: data["status"] as CohortStatus,
        };
        return NextResponse.json({ cohort });
      }
    }

    return NextResponse.json({ cohort: null });
  } catch (err) {
    console.error("Failed to fetch active cohort:", err);
    return NextResponse.json({ cohort: null });
  }
}
