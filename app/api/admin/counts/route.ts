import { NextResponse } from "next/server";

import { adminDb } from "@/services/firebaseAdmin";

export async function GET() {
  try {
    const [infoSnap, appsSnap] = await Promise.all([
      adminDb.collection("infoSessionSignups").count().get(),
      adminDb.collection("applications").count().get(),
    ]);

    const total = infoSnap.data().count + appsSnap.data().count;

    return NextResponse.json({
      total,
      info: infoSnap.data().count,
      applications: appsSnap.data().count,
    });
  } catch (err) {
    console.error("Error getting counts:", err);
    return NextResponse.json({ total: 0, info: 0, applications: 0 });
  }
}
