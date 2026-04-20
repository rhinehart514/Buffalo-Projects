import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }

  if (!builder.cohortId) {
    return NextResponse.json(
      { error: "Not enrolled in a cohort" },
      { status: 400 },
    );
  }

  const sessionsSnap = await adminDb
    .collection("cohorts")
    .doc(builder.cohortId)
    .collection("sessions")
    .orderBy("scheduledAt", "asc")
    .get();

  const sessions = sessionsSnap.docs.map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    const scheduledAtField = data["scheduledAt"] as
      | { toDate?: () => Date }
      | Date
      | undefined;
    const scheduledAt =
      scheduledAtField instanceof Date
        ? scheduledAtField
        : (scheduledAtField?.toDate?.() ?? null);

    return {
      id: doc.id,
      week: data["week"] ?? null,
      type: data["type"],
      title: data["title"],
      description: data["description"] ?? null,
      zoomLink: data["zoomLink"] ?? null,
      scheduledAt: scheduledAt?.toISOString() ?? null,
      recordingUrl: data["recordingUrl"] ?? null,
    };
  });

  return NextResponse.json({ sessions });
}
