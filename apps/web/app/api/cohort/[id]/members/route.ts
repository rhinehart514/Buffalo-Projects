import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getCohort } from "@/services/cohortService";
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
    const cohort = await getCohort(id);
    if (!cohort) {
      return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
    }

    if (!cohort.builderIds.includes(decoded.uid)) {
      return NextResponse.json(
        { error: "Not a member of this cohort" },
        { status: 403 },
      );
    }

    // Fetch members from the subcollection
    const membersSnap = await adminDb
      .collection("cohorts")
      .doc(id)
      .collection("members")
      .get();

    if (membersSnap.empty) {
      return NextResponse.json([]);
    }

    const members = membersSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        name: (data["name"] as string) ?? "Unknown",
        handle: (data["handle"] as string) ?? "",
        track: (data["track"] as string) ?? "builder",
      };
    });

    return NextResponse.json(members);
  } catch (err) {
    logger.error("Error listing cohort members:", err);
    return NextResponse.json(
      { error: "Failed to list members" },
      { status: 500 },
    );
  }
}
