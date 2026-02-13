import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const appRef = adminDb.collection("applications").doc(id);
  const appDoc = await appRef.get();

  if (!appDoc.exists) {
    return NextResponse.json(
      { error: "Application not found" },
      { status: 404 },
    );
  }

  await appRef.update({
    status: "rejected",
    reviewedAt: new Date(),
    reviewedBy: admin.uid,
  });

  return NextResponse.json({ success: true });
}
