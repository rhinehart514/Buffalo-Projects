import { NextResponse } from "next/server";

import { getOrganizationBySlug } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import { verifyAuth } from "@/lib/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await params;

  try {
    const org = await getOrganizationBySlug(slug);
    if (!org) {
      return NextResponse.json(
        { error: "Organization not found" },
        { status: 404 },
      );
    }

    if (!org.memberUids.includes(decoded.uid)) {
      return NextResponse.json({ error: "Not a member" }, { status: 403 });
    }

    // Get all opportunities for this org
    const oppsSnap = await adminDb
      .collection("opportunities")
      .where("orgId", "==", org.id)
      .get();

    const oppIds = oppsSnap.docs.map((d) => d.id);

    if (oppIds.length === 0) {
      return NextResponse.json({ applications: [] });
    }

    // Get applications for these opportunities (Firestore 'in' supports max 30)
    const batchIds = oppIds.slice(0, 30);
    const appsSnap = await adminDb
      .collection("opportunityApplications")
      .where("opportunityId", "in", batchIds)
      .orderBy("createdAt", "desc")
      .get();

    const applications = appsSnap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      const createdAt = raw["createdAt"];
      const viewedAt = raw["viewedAt"];
      return {
        id: d.id,
        opportunityId: raw["opportunityId"] as string,
        builderId: raw["builderId"] as string,
        builderHandle: raw["builderHandle"] as string,
        builderName: raw["builderName"] as string,
        message: (raw["message"] as string) ?? null,
        status: raw["status"] as string,
        createdAt:
          createdAt && typeof createdAt === "object" && "toDate" in createdAt
            ? (createdAt as { toDate: () => Date }).toDate()
            : createdAt,
        viewedAt:
          viewedAt && typeof viewedAt === "object" && "toDate" in viewedAt
            ? (viewedAt as { toDate: () => Date }).toDate()
            : (viewedAt ?? null),
      };
    });

    return NextResponse.json({ applications });
  } catch (err) {
    console.error("Error fetching applications:", err);
    return NextResponse.json(
      { error: "Failed to load applications" },
      { status: 500 },
    );
  }
}
