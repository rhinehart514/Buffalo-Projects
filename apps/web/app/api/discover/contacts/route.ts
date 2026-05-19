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
      .collection("contactRequests")
      .where("builderId", "==", decoded.uid)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();

    return NextResponse.json({
      requests: snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
    });
  } catch (err) {
    logger.error("Error fetching discovery contact requests:", err);
    return NextResponse.json(
      { error: "Failed to fetch contact requests" },
      { status: 500 },
    );
  }
}
