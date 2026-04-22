import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snap = await adminDb.collection("builders").doc(decoded.uid).get();
    const data = snap.data();
    const savedOpportunities: string[] =
      (data?.["savedOpportunities"] as string[]) ?? [];
    return NextResponse.json({ savedOpportunities });
  } catch (err) {
    logger.error("Error fetching saved opportunities:", err);
    return NextResponse.json(
      { error: "Failed to fetch saved opportunities" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { opportunityId?: string };
    const { opportunityId } = body;

    if (!opportunityId || typeof opportunityId !== "string") {
      return NextResponse.json(
        { error: "opportunityId is required" },
        { status: 400 },
      );
    }

    const builderRef = adminDb.collection("builders").doc(decoded.uid);
    const snap = await builderRef.get();
    const data = snap.data();
    const current: string[] = (data?.["savedOpportunities"] as string[]) ?? [];

    if (current.includes(opportunityId)) {
      await builderRef.update({
        savedOpportunities: FieldValue.arrayRemove(opportunityId),
      });
      return NextResponse.json({ saved: false });
    } else {
      await builderRef.update({
        savedOpportunities: FieldValue.arrayUnion(opportunityId),
      });
      return NextResponse.json({ saved: true });
    }
  } catch (err) {
    logger.error("Error toggling saved opportunity:", err);
    return NextResponse.json(
      { error: "Failed to toggle saved opportunity" },
      { status: 500 },
    );
  }
}
