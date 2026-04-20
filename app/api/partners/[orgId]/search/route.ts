import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string }>;
}

export async function GET(request: Request, { params }: Params) {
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

  const orgData = orgSnap.data() as Record<string, unknown>;
  if (orgData["type"] !== "employer") {
    return NextResponse.json(
      { error: "This endpoint is only for employer partners" },
      { status: 400 },
    );
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const school = searchParams.get("school");
  const track = searchParams.get("track");
  const minVouches = parseInt(searchParams.get("minVouches") ?? "0");
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "50"), 100);
  const sort = searchParams.get("sort") ?? "lastActiveAt";

  const baseSnap = await adminDb
    .collection("builders")
    .where("privacy", "==", "public")
    .where("openTo", "array-contains", "hiring")
    .orderBy(sort === "mostVouched" ? "vouchCount" : "lastActiveAt", "desc")
    .limit(limit * 2)
    .get();

  const candidates = await Promise.all(
    baseSnap.docs
      .filter((doc) => {
        const data = doc.data() as Record<string, unknown>;

        if (school && data["school"] !== school) {
          return false;
        }
        if (track && data["track"] !== track) {
          return false;
        }
        if (
          q &&
          !(data["name"] as string)?.toLowerCase().includes(q.toLowerCase()) &&
          !(data["handle"] as string)?.toLowerCase().includes(q.toLowerCase())
        ) {
          return false;
        }

        return true;
      })
      .slice(0, limit)
      .map(async (doc) => {
        const data = doc.data() as Record<string, unknown>;

        const vouchesSnap = await adminDb
          .collection("vouches")
          .where("builderId", "==", doc.id)
          .where("completedAt", "!=", null)
          .get();

        if (minVouches > 0 && vouchesSnap.size < minVouches) {
          return null;
        }

        const milestonesSnap = await adminDb
          .collection("builders")
          .doc(doc.id)
          .collection("milestones")
          .where("publishedAt", "!=", null)
          .limit(5)
          .get();

        const lastActiveAtField = data["lastActiveAt"] as
          | { toDate?: () => Date }
          | Date
          | undefined;
        const lastActiveAt =
          lastActiveAtField instanceof Date
            ? lastActiveAtField
            : (lastActiveAtField?.toDate?.() ?? null);

        return {
          uid: doc.id,
          handle: (data["handle"] as string) ?? null,
          name: (data["name"] as string) ?? null,
          avatarUrl: (data["avatarUrl"] as string) ?? null,
          track: (data["track"] as string) ?? "builder",
          school: (data["school"] as string) ?? null,
          headline: (data["headline"] as string) ?? null,
          vouchCount: vouchesSnap.size,
          milestoneCount: milestonesSnap.size,
          lastActiveAt: lastActiveAt?.toISOString() ?? null,
        };
      }),
  );

  return NextResponse.json({
    candidates: candidates.filter(Boolean),
  });
}
