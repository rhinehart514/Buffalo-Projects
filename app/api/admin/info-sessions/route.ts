import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snapshot = await adminDb
      .collection("infoSessionSignups")
      .orderBy("submittedAt", "desc")
      .get();

    const signups = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json({ signups });
  } catch (err) {
    console.error("Error listing info session signups:", err);
    return NextResponse.json(
      { error: "Failed to list signups" },
      { status: 500 },
    );
  }
}
