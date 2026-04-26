import { FieldValue } from "firebase-admin/firestore";
import { nanoid } from "nanoid";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { sendTransactionalEmail } from "@/services/outboundNotificationService";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_INVITES_PER_CALL = 50;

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

  if (cohortData["status"] === "completed") {
    return NextResponse.json(
      { error: "Cannot invite to a completed cohort" },
      { status: 400 },
    );
  }

  const body = (await request.json()) as {
    invites?: Array<{ email?: string; name?: string }>;
  };

  if (!body.invites || !Array.isArray(body.invites)) {
    return NextResponse.json(
      { error: "invites array is required" },
      { status: 400 },
    );
  }

  const invites = body.invites.slice(0, MAX_INVITES_PER_CALL);
  let sentCount = 0;
  let skippedCount = 0;

  const batch = adminDb.batch();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  // Track created invites for email sending
  const createdInvites: Array<{
    email: string;
    name: string | null;
    token: string;
  }> = [];

  for (const invite of invites) {
    if (!invite.email || !EMAIL_REGEX.test(invite.email)) {
      skippedCount++;
      continue;
    }

    const email = invite.email.toLowerCase().trim();

    const existingSnap = await adminDb
      .collection("cohortInvites")
      .where("cohortId", "==", cohortId)
      .where("email", "==", email)
      .where("redeemed", "==", false)
      .limit(1)
      .get();

    if (!existingSnap.empty) {
      skippedCount++;
      continue;
    }

    const token = nanoid(21);
    const inviteRef = adminDb.collection("cohortInvites").doc(token);

    batch.set(inviteRef, {
      token,
      cohortId,
      chapterId,
      email,
      name: invite.name?.trim() ?? null,
      expiresAt,
      redeemed: false,
      invitedBy: decoded.uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    createdInvites.push({ email, name: invite.name?.trim() ?? null, token });
    sentCount++;
  }

  await batch.commit();

  // Send invite emails for successfully created invites
  const cohortName = (cohortData["name"] as string) || "a Buffalo cohort";
  const inviterSnap = await adminDb.collection("users").doc(decoded.uid).get();
  const inviterName =
    (inviterSnap.data()?.["displayName"] as string) || "A Buffalo organizer";

  for (const { email, name, token } of createdInvites) {
    const acceptUrl = `${process.env["NEXT_PUBLIC_APP_URL"] || "https://buffaloprojects.com"}/invite/cohort/${token}`;
    await sendTransactionalEmail(email, "transactional.inviteCohort", {
      cohortName,
      inviterName,
      acceptUrl,
      inviteeName: name || "",
    });
  }

  return NextResponse.json({ sentCount, skippedCount });
}
