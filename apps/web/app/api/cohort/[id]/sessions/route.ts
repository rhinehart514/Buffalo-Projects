import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

function toISO(v: unknown): string | null {
  if (!v) {
    return null;
  }
  if (v instanceof Date) {
    return v.toISOString();
  }
  if (typeof v === "object" && v !== null && "toDate" in v) {
    try {
      return (v as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return null;
    }
  }
  if (typeof v === "string") {
    return v;
  }
  return null;
}

export async function GET(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const cohortSnap = await adminDb.collection("cohorts").doc(id).get();
    if (!cohortSnap.exists) {
      return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
    }

    const cohortData = cohortSnap.data() as Record<string, unknown>;
    const builderIds = (cohortData["builderIds"] ?? []) as string[];
    if (!builderIds.includes(decoded.uid)) {
      return NextResponse.json(
        { error: "Not a member of this cohort" },
        { status: 403 },
      );
    }

    const snap = await adminDb
      .collection("cohorts")
      .doc(id)
      .collection("sessions")
      .get();

    if (snap.empty) {
      return NextResponse.json([]);
    }

    const now = Date.now();
    const sessions = snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        const date = toISO(data["scheduledAt"]) ?? toISO(data["date"]) ?? null;
        const ts = date ? new Date(date).getTime() : 0;
        return {
          id: d.id,
          title: (data["title"] as string) ?? "Untitled session",
          date,
          facilitator:
            (data["facilitatorName"] as string) ??
            (data["facilitator"] as string) ??
            null,
          recordingUrl: (data["recordingUrl"] as string) ?? null,
          isPast: ts > 0 && ts < now,
        };
      })
      .sort((a, b) => {
        const aTime = a.date ? new Date(a.date).getTime() : 0;
        const bTime = b.date ? new Date(b.date).getTime() : 0;
        return aTime - bTime;
      });

    return NextResponse.json(sessions);
  } catch (err) {
    logger.error("Error listing cohort sessions:", err);
    return NextResponse.json(
      { error: "Failed to list sessions" },
      { status: 500 },
    );
  }
}
