import { NextResponse } from "next/server";

import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET() {
  try {
    const [infoSnap, appsSnap, buildersSnap, oppsSnap] = await Promise.all([
      adminDb.collection("infoSessionSignups").count().get(),
      adminDb.collection("applications").count().get(),
      adminDb.collection("builders").count().get(),
      adminDb
        .collection("opportunities")
        .where("active", "==", true)
        .count()
        .get(),
    ]);

    const total = infoSnap.data().count + appsSnap.data().count;

    return NextResponse.json({
      total,
      info: infoSnap.data().count,
      applications: appsSnap.data().count,
      builders: buildersSnap.data().count,
      opportunities: oppsSnap.data().count,
    });
  } catch (err) {
    logger.error("Error getting counts:", err);
    return NextResponse.json({
      total: 0,
      info: 0,
      applications: 0,
      builders: 0,
      opportunities: 0,
    });
  }
}
