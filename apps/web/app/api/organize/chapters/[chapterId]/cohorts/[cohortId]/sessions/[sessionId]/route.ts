import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string; sessionId: string }>;
}

type SessionType =
  | "kickoff"
  | "workshop"
  | "office-hours"
  | "peer-review"
  | "demo-day";

const VALID_SESSION_TYPES: SessionType[] = [
  "kickoff",
  "workshop",
  "office-hours",
  "peer-review",
  "demo-day",
];

export async function PATCH(request: Request, { params }: Params) {
  const { chapterId, cohortId, sessionId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;
  if (cohortData["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const sessionRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("sessions")
    .doc(sessionId);

  const sessionSnap = await sessionRef.get();
  if (!sessionSnap.exists) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    week?: number | null;
    type?: string;
    title?: string;
    description?: string | null;
    zoomLink?: string | null;
    scheduledAt?: string;
  };

  const updates: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (body.week !== undefined) {
    updates["week"] = body.week;
  }

  if (body.type !== undefined) {
    if (!VALID_SESSION_TYPES.includes(body.type as SessionType)) {
      return NextResponse.json(
        { error: "type must be one of: " + VALID_SESSION_TYPES.join(", ") },
        { status: 400 },
      );
    }
    updates["type"] = body.type;
  }

  if (body.title !== undefined) {
    if (!body.title.trim()) {
      return NextResponse.json(
        { error: "title cannot be empty" },
        { status: 400 },
      );
    }
    updates["title"] = body.title.trim();
  }

  if (body.description !== undefined) {
    updates["description"] = body.description?.trim() ?? null;
  }

  if (body.zoomLink !== undefined) {
    updates["zoomLink"] = body.zoomLink;
  }

  if (body.scheduledAt !== undefined) {
    const scheduledAt = new Date(body.scheduledAt);
    if (isNaN(scheduledAt.getTime())) {
      return NextResponse.json(
        { error: "Invalid scheduledAt date" },
        { status: 400 },
      );
    }

    const startDateField = cohortData["startDate"] as
      | { toDate?: () => Date }
      | Date
      | undefined;
    const endDateField = cohortData["endDate"] as
      | { toDate?: () => Date }
      | Date
      | undefined;

    const startDate =
      startDateField instanceof Date
        ? startDateField
        : (startDateField?.toDate?.() ?? new Date(0));
    const endDate =
      endDateField instanceof Date
        ? endDateField
        : (endDateField?.toDate?.() ?? new Date("2099-12-31"));

    const bufferStart = new Date(startDate);
    bufferStart.setDate(bufferStart.getDate() - 7);
    const bufferEnd = new Date(endDate);
    bufferEnd.setDate(bufferEnd.getDate() + 7);

    if (scheduledAt < bufferStart || scheduledAt > bufferEnd) {
      return NextResponse.json(
        { error: "Session must be scheduled within cohort window (±7 days)" },
        { status: 400 },
      );
    }

    updates["scheduledAt"] = scheduledAt;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
  await sessionRef.update(updates as any);

  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request, { params }: Params) {
  const { chapterId, cohortId, sessionId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;
  if (cohortData["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const sessionRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("sessions")
    .doc(sessionId);

  const sessionSnap = await sessionRef.get();
  if (!sessionSnap.exists) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  await sessionRef.delete();

  return NextResponse.json({ success: true });
}
