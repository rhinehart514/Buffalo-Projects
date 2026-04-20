import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  return NextResponse.json({
    chapter: { id: chapterSnap.id, ...chapterSnap.data() },
  });
}

export async function PATCH(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    name?: string;
    city?: string;
    region?: string;
    website?: string;
    logoUrl?: string;
    playbookVersion?: string;
  };

  const updates: Record<string, unknown> = {};

  if (body.name !== undefined) {
    updates["name"] = body.name.trim();
  }
  if (body.city !== undefined) {
    updates["city"] = body.city.trim();
  }
  if (body.region !== undefined) {
    updates["region"] = body.region?.trim() || null;
  }
  if (body.website !== undefined) {
    updates["website"] = body.website?.trim() || null;
  }
  if (body.logoUrl !== undefined) {
    updates["logoUrl"] = body.logoUrl || null;
  }
  if (body.playbookVersion !== undefined) {
    updates["playbookVersion"] = body.playbookVersion;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  updates["updatedAt"] = FieldValue.serverTimestamp();

  await adminDb.collection("chapters").doc(chapterId).update(updates);

  const updatedSnap = await adminDb.collection("chapters").doc(chapterId).get();
  return NextResponse.json({
    chapter: { id: chapterId, ...updatedSnap.data() },
  });
}
