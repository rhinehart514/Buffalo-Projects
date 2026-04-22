import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const opportunityId = searchParams.get("opportunityId");

  if (!opportunityId) {
    return NextResponse.json(
      { error: "opportunityId is required" },
      { status: 400 },
    );
  }

  try {
    const snap = await adminDb
      .collection("opportunityApplications")
      .where("opportunityId", "==", opportunityId)
      .where("builderId", "==", decoded.uid)
      .limit(1)
      .get();

    return NextResponse.json({ applied: !snap.empty });
  } catch (err) {
    logger.error("Error checking application:", err);
    return NextResponse.json(
      { error: "Failed to check application status" },
      { status: 500 },
    );
  }
}
