import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snap = await adminDb
      .collection("searchImpressions")
      .where("builderId", "==", decoded.uid)
      .orderBy("createdAt", "desc")
      .limit(25)
      .get();

    return NextResponse.json({
      impressions: snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
    });
  } catch (err) {
    logger.error("Error fetching discovery search impressions:", err);
    return NextResponse.json(
      { error: "Failed to fetch search impressions" },
      { status: 500 },
    );
  }
}
