import { NextResponse } from "next/server";

import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string }>;
}

export async function GET(_request: Request, { params }: Params) {
  const { chapterId } = await params;

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const sponsorsSnap = await adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("sponsors")
    .where("stage", "==", "paid")
    .get();

  const sponsors = sponsorsSnap.docs
    .filter((doc) => {
      const data = doc.data() as Record<string, unknown>;
      return data["demoDayAccess"] === true || data["tier"] !== null;
    })
    .map((doc) => {
      const data = doc.data() as Record<string, unknown>;
      return {
        id: doc.id,
        companyName: data["companyName"],
        tier: data["tier"] ?? null,
        logoUrl: data["logoUrl"] ?? null,
        websiteUrl: data["websiteUrl"] ?? null,
      };
    });

  return NextResponse.json({ sponsors });
}
