/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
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
      .orderBy("createdAt", "desc")
      .get();

    const mentors = snapshot.docs.map((doc) => {
      const data = doc.data();
      const ts = data["createdAt"] ?? data["submittedAt"];
      return {
        id: doc.id,
        ...data,
        submittedAt: ts?.toDate?.() ? ts.toDate().toISOString() : (ts ?? null),
      };
    });

    return NextResponse.json({ mentors });
  } catch (err) {
    console.error("Error listing mentors:", err);
    return NextResponse.json(
      { error: "Failed to list mentors" },
      { status: 500 },
    );
  }
}
