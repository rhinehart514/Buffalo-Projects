import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const cohortSnap = await adminDb.collection("cohorts").doc(id).get();
    if (!cohortSnap.exists) {
      return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
    }

    const cohortData = cohortSnap.data() as Record<string, unknown>;
    const builderIds = (cohortData["builderIds"] ?? []) as string[];
    if (!builderIds.includes(decoded.uid)) {
      return NextResponse.json(
        { error: "Not a member of this cohort" },
        { status: 403 },
      );
    }

    const snap = await adminDb
      .collection("cohorts")
      .doc(id)
      .collection("resources")
      .get();

    if (snap.empty) {
      return NextResponse.json([]);
    }

    const resources = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawType = (data["type"] as string) ?? "resource";
      const type = rawType === "video" ? "video" : "resource";
      return {
        id: d.id,
        type,
        title: (data["title"] as string) ?? "Untitled",
        description: (data["description"] as string) ?? "",
        url: (data["url"] as string) ?? "",
        category: (data["category"] as string) ?? "general",
        ...(data["duration"] ? { duration: data["duration"] } : {}),
        ...(data["icon"] ? { icon: data["icon"] } : {}),
      };
    });

    return NextResponse.json(resources);
  } catch (err) {
    logger.error("Error listing cohort resources:", err);
    return NextResponse.json(
      { error: "Failed to list resources" },
      { status: 500 },
    );
  }
}
