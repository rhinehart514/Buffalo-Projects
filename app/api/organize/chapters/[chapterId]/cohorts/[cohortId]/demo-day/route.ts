import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

interface AgendaItem {
  slot: number;
  builderId?: string;
  durationMinutes: number;
  title?: string;
}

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

  const demoDayRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("demoDay")
    .doc("config");

  const demoDaySnap = await demoDayRef.get();
  if (!demoDaySnap.exists) {
    return NextResponse.json({ config: null });
  }

  const data = demoDaySnap.data() as Record<string, unknown>;
  const scheduledAtField = data["scheduledAt"] as
    | { toDate?: () => Date }
    | Date
    | undefined;
  const scheduledAt =
    scheduledAtField instanceof Date
      ? scheduledAtField
      : (scheduledAtField?.toDate?.() ?? null);

  return NextResponse.json({
    config: {
      ...data,
      scheduledAt: scheduledAt?.toISOString() ?? null,
    },
  });
}

export async function PATCH(request: Request, { params }: Params) {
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
    scheduledAt?: string;
    venue?: string | null;
    livestreamUrl?: string | null;
    capacity?: number | null;
    agenda?: AgendaItem[];
    publicEventPageSlug?: string | null;
  };

  const demoDayRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("demoDay")
    .doc("config");

  const demoDaySnap = await demoDayRef.get();

  const updates: Record<string, unknown> = {
    cohortId,
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (body.scheduledAt !== undefined) {
    const date = new Date(body.scheduledAt);
    if (isNaN(date.getTime())) {
      return NextResponse.json(
        { error: "Invalid scheduledAt date" },
        { status: 400 },
      );
    }
    updates["scheduledAt"] = date;
  }

  if (body.venue !== undefined) {
    updates["venue"] = body.venue;
  }

  if (body.livestreamUrl !== undefined) {
    updates["livestreamUrl"] = body.livestreamUrl;
  }

  if (body.capacity !== undefined) {
    updates["capacity"] = body.capacity;
  }

  if (body.agenda !== undefined) {
    const totalMinutes = body.agenda.reduce(
      (sum, item) => sum + (item.durationMinutes ?? 0),
      0,
    );
    if (totalMinutes > 180) {
      return NextResponse.json(
        { error: "Agenda total cannot exceed 180 minutes" },
        { status: 400 },
      );
    }
    updates["agenda"] = body.agenda;
  }

  if (body.publicEventPageSlug !== undefined) {
    updates["publicEventPageSlug"] = body.publicEventPageSlug;
  }

  if (demoDaySnap.exists) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
    await demoDayRef.update(updates as any);
  } else {
    updates["employerInvites"] = [];
    if (!updates["agenda"]) {
      updates["agenda"] = [];
    }
    await demoDayRef.set(updates);
  }

  return NextResponse.json({ success: true });
}
