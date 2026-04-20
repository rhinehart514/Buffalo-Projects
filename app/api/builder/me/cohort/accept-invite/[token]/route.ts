import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ token: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { token } = await params;

  const inviteSnap = await adminDb.collection("cohortInvites").doc(token).get();
  if (!inviteSnap.exists) {
    return NextResponse.json({ error: "Invalid invite" }, { status: 404 });
  }

  const invite = inviteSnap.data() as Record<string, unknown>;

  if (invite["redeemed"]) {
    return NextResponse.json(
      { error: "Invite already redeemed" },
      { status: 400 },
    );
  }

  const expiresAtField = invite["expiresAt"] as
    | { toDate?: () => Date }
    | Date
    | undefined;
  const expiresAt =
    expiresAtField instanceof Date
      ? expiresAtField
      : (expiresAtField?.toDate?.() ?? new Date(0));

  if (expiresAt < new Date()) {
    return NextResponse.json({ error: "Invite expired" }, { status: 400 });
  }

  const inviteEmail = (invite["email"] as string).toLowerCase();
  const userEmail = (decoded.email ?? "").toLowerCase();

  if (inviteEmail !== userEmail) {
    return NextResponse.json(
      { error: "Email does not match invite" },
      { status: 403 },
    );
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found. Complete onboarding first." },
      { status: 404 },
    );
  }

  if (builder.cohortId) {
    return NextResponse.json(
      { error: "Already enrolled in a cohort" },
      { status: 400 },
    );
  }

  const cohortId = invite["cohortId"] as string;

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;
  if (cohortData["status"] === "completed") {
    return NextResponse.json(
      { error: "Cohort is already completed" },
      { status: 400 },
    );
  }

  await adminDb.runTransaction((tx) => {
    tx.update(adminDb.collection("cohortInvites").doc(token), {
      redeemed: true,
      redeemedAt: FieldValue.serverTimestamp(),
      redeemedBy: decoded.uid,
    });

    tx.update(adminDb.collection("builders").doc(decoded.uid), {
      cohortId,
      chapterId: cohortData["chapterId"],
      mode: "cohort",
      currentWeek: 1,
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.update(adminDb.collection("cohorts").doc(cohortId), {
      builderIds: FieldValue.arrayUnion(decoded.uid),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return NextResponse.json({
    success: true,
    cohortId,
    cohortName: cohortData["name"],
  });
}
