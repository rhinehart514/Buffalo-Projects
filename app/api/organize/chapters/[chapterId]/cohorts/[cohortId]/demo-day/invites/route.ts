import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

interface InviteInput {
  orgId?: string;
  email: string;
  name?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  const demoDayRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("demoDay")
    .doc("config");

  const demoDaySnap = await demoDayRef.get();
  if (!demoDaySnap.exists) {
    return NextResponse.json(
      { error: "Demo day not configured" },
      { status: 400 },
    );
  }

  const body = (await request.json()) as {
    invites?: InviteInput[];
    templateKey?: "initial" | "reminder-1w" | "reminder-1d";
  };

  if (!body.invites || !Array.isArray(body.invites)) {
    return NextResponse.json(
      { error: "invites array is required" },
      { status: 400 },
    );
  }

  const demoDayData = demoDaySnap.data() as Record<string, unknown>;
  const existingInvites = (demoDayData["employerInvites"] ?? []) as Array<{
    email: string;
    [key: string]: unknown;
  }>;
  const existingEmails = new Set(
    existingInvites.map((i) => i.email.toLowerCase()),
  );

  const newInvites: Array<{
    orgId: string | null;
    email: string;
    name: string | null;
    rsvp: string;
    invitedAt: Date;
    invitedBy: string;
  }> = [];

  let skippedCount = 0;

  for (const invite of body.invites.slice(0, 100)) {
    if (!invite.email || !EMAIL_REGEX.test(invite.email)) {
      skippedCount++;
      continue;
    }

    const email = invite.email.toLowerCase().trim();
    if (existingEmails.has(email)) {
      skippedCount++;
      continue;
    }

    newInvites.push({
      orgId: invite.orgId ?? null,
      email,
      name: invite.name?.trim() ?? null,
      rsvp: "invited",
      invitedAt: new Date(),
      invitedBy: decoded.uid,
    });

    existingEmails.add(email);
  }

  if (newInvites.length > 0) {
    await demoDayRef.update({
      employerInvites: FieldValue.arrayUnion(...newInvites),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  return NextResponse.json({
    addedCount: newInvites.length,
    skippedCount,
  });
}
