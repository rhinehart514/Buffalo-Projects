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
      .collection("infoSessionSignups")
      .orderBy("createdAt", "desc")
      .get();

    const signups = snapshot.docs.map((doc) => {
      const data = doc.data();
      // Normalize createdAt → submittedAt for dashboard compatibility
      const ts = data["createdAt"] ?? data["submittedAt"];
      return {
        id: doc.id,
        ...data,
        submittedAt: ts?.toDate?.() ? ts.toDate().toISOString() : (ts ?? null),
      };
    });

    return NextResponse.json({ signups });
  } catch (err) {
    console.error("Error listing info session signups:", err);
    return NextResponse.json(
      { error: "Failed to list signups" },
      { status: 500 },
    );
  }
}
