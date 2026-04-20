import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string; uid: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { orgId, uid } = await params;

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

  const builderSnap = await adminDb.collection("builders").doc(uid).get();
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

  const milestonesSnap = await adminDb
    .collection("builders")
    .doc(uid)
    .collection("milestones")
    .where("publishedAt", "!=", null)
    .orderBy("publishedAt", "desc")
    .limit(10)
    .get();

  const milestones = milestonesSnap.docs.map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    const publishedAtField = data["publishedAt"] as
      | { toDate?: () => Date }
      | undefined;
    return {
      id: doc.id,
      title: data["title"],
      week: data["week"],
      publishedAt: publishedAtField?.toDate?.().toISOString() ?? null,
    };
  });

  const vouchesSnap = await adminDb
    .collection("vouches")
    .where("builderId", "==", uid)
    .where("completedAt", "!=", null)
    .limit(5)
    .get();

  const vouches = await Promise.all(
    vouchesSnap.docs.map(async (doc) => {
      const data = doc.data() as Record<string, unknown>;
      const voucherId = data["voucherId"] as string;

      const voucherSnap = await adminDb
        .collection("builders")
        .doc(voucherId)
        .get();
      const voucherData = voucherSnap.exists
        ? (voucherSnap.data() as Record<string, unknown>)
        : null;

      return {
        id: doc.id,
        relationship: data["relationship"],
        content: data["content"],
        voucherName: voucherData?.["name"] ?? null,
        voucherHandle: voucherData?.["handle"] ?? null,
      };
    }),
  );

  await adminDb.collection("employerMatches").add({
    employerOrgId: orgId,
    builderId: uid,
    status: "viewed",
    viewedBy: decoded.uid,
    viewedAt: FieldValue.serverTimestamp(),
    createdAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({
    candidate: {
      uid,
      handle: builderData["handle"] ?? null,
      name: builderData["name"] ?? null,
      avatarUrl: builderData["avatarUrl"] ?? null,
      headline: builderData["headline"] ?? null,
      bio: builderData["bio"] ?? null,
      track: builderData["track"] ?? "builder",
      school: builderData["school"] ?? null,
      major: builderData["major"] ?? null,
      gradYear: builderData["gradYear"] ?? null,
      location: builderData["location"] ?? null,
      linkedinUrl: builderData["linkedinUrl"] ?? null,
      githubUrl: builderData["githubUrl"] ?? null,
      websiteUrl: builderData["websiteUrl"] ?? null,
    },
    milestones,
    vouches,
    vouchCount: vouchesSnap.size,
    milestoneCount: milestonesSnap.size,
  });
}
