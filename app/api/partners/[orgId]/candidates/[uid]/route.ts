import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { getBuilder } from "@/services/acceleratorService";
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

  const builder = await getBuilder(uid);
  if (!builder) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  if (builder.privacy !== "public") {
    return NextResponse.json(
      { error: "Builder profile is not public" },
      { status: 403 },
    );
  }

  const openTo = builder.openTo ?? [];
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

      const voucher = await getBuilder(voucherId);

      return {
        id: doc.id,
        relationship: data["relationship"],
        content: data["content"],
        voucherName: voucher?.name ?? null,
        voucherHandle: voucher?.handle ?? null,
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

  // Cast to allow access to fields that may exist in Firestore but not in Builder type
  const builderData = builder as unknown as Record<string, unknown>;

  return NextResponse.json({
    candidate: {
      uid,
      handle: builder.handle ?? null,
      name: builder.name ?? null,
      avatarUrl: builder.avatarUrl ?? null,
      headline: builderData["headline"] ?? null,
      bio: builder.bio ?? null,
      track: builder.track ?? "builder",
      school: builder.school ?? null,
      major: builder.major ?? null,
      gradYear: builder.gradYear ?? null,
      location: builderData["location"] ?? null,
      linkedinUrl: builder.socialLinks?.linkedin ?? null,
      githubUrl: builder.socialLinks?.github ?? null,
      websiteUrl: builder.socialLinks?.website ?? null,
    },
    milestones,
    vouches,
    vouchCount: vouchesSnap.size,
    milestoneCount: milestonesSnap.size,
  });
}
