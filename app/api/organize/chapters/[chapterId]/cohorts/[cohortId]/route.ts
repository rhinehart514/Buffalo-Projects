import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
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

  const data = cohortSnap.data() as Record<string, unknown>;
  if (data["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  return NextResponse.json({ cohort: { id: cohortSnap.id, ...data } });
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

  const existing = cohortSnap.data() as Record<string, unknown>;
  if (existing["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    name?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    weeks?: number;
    podSize?: number;
  };

  const updates: Record<string, unknown> = {};

  if (body.name !== undefined) {
    updates["name"] = body.name.trim();
  }
  if (body.description !== undefined) {
    updates["description"] = body.description?.trim() || null;
  }
  if (body.startDate !== undefined) {
    const d = new Date(body.startDate);
    if (!isNaN(d.getTime())) {
      updates["startDate"] = d;
    }
  }
  if (body.endDate !== undefined) {
    const d = new Date(body.endDate);
    if (!isNaN(d.getTime())) {
      updates["endDate"] = d;
    }
  }
  if (body.weeks !== undefined) {
    updates["weeks"] = body.weeks;
  }
  if (body.podSize !== undefined) {
    updates["podSize"] = Math.min(Math.max(body.podSize, 3), 6);
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  updates["updatedAt"] = FieldValue.serverTimestamp();

  await adminDb.collection("cohorts").doc(cohortId).update(updates);

  const updatedSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  return NextResponse.json({ cohort: { id: cohortId, ...updatedSnap.data() } });
}

export async function DELETE(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const data = cohortSnap.data() as Record<string, unknown>;
  if (data["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  if (data["status"] !== "upcoming") {
    return NextResponse.json(
      { error: "Only upcoming cohorts can be deleted" },
      { status: 400 },
    );
  }

  const builderIds = (data["builderIds"] ?? []) as string[];
  if (builderIds.length > 0) {
    return NextResponse.json(
      { error: "Cannot delete cohort with enrolled builders" },
      { status: 400 },
    );
  }

  await adminDb.collection("cohorts").doc(cohortId).delete();

  return new NextResponse(null, { status: 204 });
}
