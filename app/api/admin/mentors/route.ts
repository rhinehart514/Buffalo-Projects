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
      .collection("mentors")
      .orderBy("submittedAt", "desc")
      .get();

    const mentors = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json({ mentors });
  } catch (err) {
    console.error("Error listing mentors:", err);
    return NextResponse.json(
      { error: "Failed to list mentors" },
      { status: 500 },
    );
  }
}
