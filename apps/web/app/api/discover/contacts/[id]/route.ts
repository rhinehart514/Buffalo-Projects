import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [{ id }, body] = await Promise.all([
      params,
      request.json() as Promise<{ status?: unknown }>,
    ]);
    const nextStatus = body.status;
    if (nextStatus !== "accepted" && nextStatus !== "declined") {
      return NextResponse.json(
        { error: "status must be accepted or declined" },
        { status: 400 },
      );
    }

    const ref = adminDb.collection("contactRequests").doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json(
        { error: "Contact request not found" },
        { status: 404 },
      );
    }
    if (snap.data()?.["builderId"] !== decoded.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await ref.update({
      status: nextStatus,
      respondedAt: FieldValue.serverTimestamp(),
    });
    await recordDiscoveryEvent("discovery_contact_responded", {
      requestId: id,
      builderId: decoded.uid,
      status: nextStatus,
    });

    return NextResponse.json({ request: { id, status: nextStatus } });
  } catch (err) {
    logger.error("Error responding to discovery contact request:", err);
    return NextResponse.json(
      { error: "Failed to update contact request" },
      { status: 500 },
    );
  }
}
