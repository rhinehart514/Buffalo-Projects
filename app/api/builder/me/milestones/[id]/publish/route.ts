import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const docRef = adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("milestones")
    .doc(id);

  const docSnap = await docRef.get();
  if (!docSnap.exists) {
    return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
  }

  const data = docSnap.data() as Record<string, unknown>;
  if (data["publishedAt"]) {
    return NextResponse.json({ message: "Already published" });
  }

  await docRef.update({
    publishedAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ success: true });
}
