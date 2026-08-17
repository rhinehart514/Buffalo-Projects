import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const [infoSnap, appsSnap, buildersSnap] = await Promise.all([
      adminDb.collection("infoSessionSignups").count().get(),
      adminDb.collection("applications").count().get(),
      adminDb.collection("builders").count().get(),
    ]);

    const total = infoSnap.data().count + appsSnap.data().count;

    return NextResponse.json(
      {
        total,
        info: infoSnap.data().count,
        applications: appsSnap.data().count,
        builders: buildersSnap.data().count,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    logger.error("Error getting counts:", err);
    return NextResponse.json(
      {
        total: 0,
        info: 0,
        applications: 0,
        builders: 0,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
