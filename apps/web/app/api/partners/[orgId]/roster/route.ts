import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { orgId } = await params;

  const decoded = await requireRole(request, "partner-university", {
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

  const orgData = orgSnap.data() as Record<string, unknown>;
  if (orgData["type"] !== "university") {
    return NextResponse.json(
      { error: "This endpoint is only for university partners" },
      { status: 400 },
    );
  }

  const school = (orgData["school"] as string) ?? null;
  if (!school) {
    return NextResponse.json(
      { error: "Organization has no school scope configured" },
      { status: 400 },
    );
  }

  const { searchParams } = new URL(request.url);
  const track = searchParams.get("track");
  const cohortId = searchParams.get("cohort");
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "50"), 100);

  const baseQuery = adminDb
    .collection("builders")
    .where("school", "==", school)
    .where("privacy", "in", ["public", "link"]);

  const buildersSnap = await baseQuery.limit(limit).get();

  const roster = await Promise.all(
    buildersSnap.docs
      .filter((doc) => {
        const data = doc.data() as Record<string, unknown>;
        if (track && data["track"] !== track) {
          return false;
        }
        if (cohortId && data["cohortId"] !== cohortId) {
          return false;
        }
        return true;
      })
      .map(async (doc) => {
        const data = doc.data() as Record<string, unknown>;

        const milestonesSnap = await adminDb
          .collection("builders")
          .doc(doc.id)
          .collection("milestones")
          .where("publishedAt", "!=", null)
          .get();

        return {
          uid: doc.id,
          handle: data["handle"] ?? null,
          name: data["name"] ?? null,
          avatarUrl: data["avatarUrl"] ?? null,
          track: data["track"] ?? "builder",
          school: data["school"] ?? null,
          major: data["major"] ?? null,
          gradYear: data["gradYear"] ?? null,
          cohortId: data["cohortId"] ?? null,
          milestoneCount: milestonesSnap.size,
        };
      }),
  );

  return NextResponse.json({
    school,
    roster,
    count: roster.length,
  });
}
