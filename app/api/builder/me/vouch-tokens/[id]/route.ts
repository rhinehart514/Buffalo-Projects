import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const docRef = adminDb.collection("vouchTokens").doc(id);
  const docSnap = await docRef.get();

  if (!docSnap.exists) {
    return NextResponse.json({ error: "Token not found" }, { status: 404 });
  }

  const data = docSnap.data() as Record<string, unknown>;
  if (data["builderId"] !== decoded.uid) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  await docRef.update({
    revokedAt: FieldValue.serverTimestamp(),
    redeemed: true,
  });

  return new NextResponse(null, { status: 204 });
}
