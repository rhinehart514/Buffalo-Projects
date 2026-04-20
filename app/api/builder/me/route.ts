import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json({ builder: null });
  }

  return NextResponse.json({ builder });
}

export async function DELETE(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }

  const confirmHeader = request.headers.get("X-Confirm-Delete");
  if (confirmHeader !== builder.handle) {
    return NextResponse.json(
      {
        error: "Deletion requires X-Confirm-Delete header matching your handle",
      },
      { status: 400 },
    );
  }

  const builderRef = adminDb.collection("builders").doc(decoded.uid);

  await builderRef.update({
    deletedAt: FieldValue.serverTimestamp(),
    privacy: "private",
    profilePublic: false,
    githubAccessToken: FieldValue.delete(),
    gbpAccessToken: FieldValue.delete(),
    gbpRefreshToken: FieldValue.delete(),
    apiKeyHash: FieldValue.delete(),
  });

  const evidenceSourcesSnap = await builderRef
    .collection("evidenceSources")
    .get();
  const batch = adminDb.batch();
  for (const doc of evidenceSourcesSnap.docs) {
    batch.update(doc.ref, {
      status: "disconnected",
      encryptedAccessToken: FieldValue.delete(),
      encryptedRefreshToken: FieldValue.delete(),
      disconnectedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();

  return NextResponse.json({ success: true });
}
