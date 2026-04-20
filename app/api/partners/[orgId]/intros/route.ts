import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { orgId } = await params;

  const decoded = await requireRole(request, "partner-employer", {
    organizationId: orgId,
  });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const orgSnap = await adminDb.collection("organizations").doc(orgId).get();
  if (!orgSnap.exists) {
    return NextResponse.json(
      { error: "Organization not found" },
      { status: 404 },
    );
  }

  const body = (await request.json()) as {
    candidateUid?: string;
    jobTitle?: string;
    jobUrl?: string;
    message?: string;
  };

  if (!body.candidateUid) {
    return NextResponse.json(
      { error: "candidateUid is required" },
      { status: 400 },
    );
  }

  const builderSnap = await adminDb
    .collection("builders")
    .doc(body.candidateUid)
    .get();

  if (!builderSnap.exists) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  const builderData = builderSnap.data() as Record<string, unknown>;

  if (builderData["privacy"] !== "public") {
    return NextResponse.json(
      { error: "Builder profile is not public" },
      { status: 403 },
    );
  }

  const openTo = (builderData["openTo"] ?? []) as string[];
  if (!openTo.includes("hiring")) {
    return NextResponse.json(
      { error: "Builder is not open to hiring" },
      { status: 403 },
    );
  }

  const existingSnap = await adminDb
    .collection("employerMatches")
    .where("employerOrgId", "==", orgId)
    .where("builderId", "==", body.candidateUid)
    .where("status", "in", ["proposed", "sent", "responded"])
    .limit(1)
    .get();

  if (!existingSnap.empty) {
    return NextResponse.json(
      { error: "An intro request for this candidate is already in progress" },
      { status: 400 },
    );
  }

  const chapterId = (builderData["chapterId"] as string) ?? null;

  const matchRef = adminDb.collection("employerMatches").doc();

  await matchRef.set({
    employerOrgId: orgId,
    builderId: body.candidateUid,
    chapterId,
    status: "proposed",
    jobTitle: body.jobTitle?.trim() ?? null,
    jobUrl: body.jobUrl ?? null,
    employerMessage: body.message?.trim() ?? null,
    requestedBy: decoded.uid,
    createdAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ matchId: matchRef.id }, { status: 202 });
}
