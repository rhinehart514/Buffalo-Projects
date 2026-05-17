import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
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

export async function GET(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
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

  const sessionsSnap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("sessions")
    .orderBy("scheduledAt", "asc")
    .get();

  const sessions = sessionsSnap.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  return NextResponse.json({ sessions });
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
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

  const body = (await request.json()) as {
    week?: number;
    type?: string;
    title?: string;
    description?: string;
    zoomLink?: string;
    scheduledAt?: string;
  };

  if (!body.title?.trim()) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }

  if (!body.type || !VALID_SESSION_TYPES.includes(body.type as SessionType)) {
    return NextResponse.json(
      { error: "type must be one of: " + VALID_SESSION_TYPES.join(", ") },
      { status: 400 },
    );
  }

  if (!body.scheduledAt) {
    return NextResponse.json(
      { error: "scheduledAt is required" },
      { status: 400 },
    );
  }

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

  const sessionRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("sessions")
    .doc();

  await sessionRef.set({
    cohortId,
    week: body.week ?? null,
    type: body.type,
    title: body.title.trim(),
    description: body.description?.trim() ?? null,
    zoomLink: body.zoomLink ?? null,
    scheduledAt,
    recordingUrl: null,
    createdAt: FieldValue.serverTimestamp(),
    createdBy: decoded.uid,
  });

  return NextResponse.json(
    {
      session: {
        id: sessionRef.id,
        cohortId,
        week: body.week ?? null,
        type: body.type,
        title: body.title.trim(),
        scheduledAt: scheduledAt.toISOString(),
      },
    },
    { status: 201 },
  );
}
