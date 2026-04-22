import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      opportunityId?: string;
      message?: string;
    };

    if (!body.opportunityId?.trim()) {
      return NextResponse.json(
        { error: "opportunityId is required" },
        { status: 400 },
      );
    }

    // Get the opportunity
    const oppSnap = await adminDb
      .collection("opportunities")
      .doc(body.opportunityId)
      .get();
    if (!oppSnap.exists) {
      return NextResponse.json(
        { error: "Opportunity not found" },
        { status: 404 },
      );
    }

    // Get the builder
    const builderSnap = await adminDb
      .collection("builders")
      .doc(decoded.uid)
      .get();
    if (!builderSnap.exists) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    const builder = builderSnap.data() as Record<string, unknown>;

    // Check for duplicate application
    const existing = await adminDb
      .collection("opportunityApplications")
      .where("opportunityId", "==", body.opportunityId)
      .where("builderId", "==", decoded.uid)
      .limit(1)
      .get();

    if (!existing.empty) {
      return NextResponse.json(
        { error: "You have already applied to this opportunity" },
        { status: 409 },
      );
    }

    // Create application
    const applicationData = {
      opportunityId: body.opportunityId,
      builderId: decoded.uid,
      builderHandle: (builder["handle"] as string) || "",
      builderName: (builder["name"] as string) || "",
      message: body.message?.trim().slice(0, 500) || null,
      status: "pending",
      createdAt: new Date(),
    };

    const ref = await adminDb
      .collection("opportunityApplications")
      .add(applicationData);

    return NextResponse.json(
      { id: ref.id, ...applicationData },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Error creating application:", err);
    return NextResponse.json(
      { error: "Failed to submit application" },
      { status: 500 },
    );
  }
}
