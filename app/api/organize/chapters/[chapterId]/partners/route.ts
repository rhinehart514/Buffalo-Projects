import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const agreementsSnap = await adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("agreements")
    .where("stage", "==", "active")
    .get();

  const partnerIds = new Set<string>();
  for (const doc of agreementsSnap.docs) {
    const data = doc.data() as Record<string, unknown>;
    if (data["partnerId"]) {
      partnerIds.add(data["partnerId"] as string);
    }
  }

  if (partnerIds.size === 0) {
    return NextResponse.json({ partners: [] });
  }

  const partnerIdsArray = Array.from(partnerIds).slice(0, 30);
  const partnersSnap = await adminDb
    .collection("organizations")
    .where("__name__", "in", partnerIdsArray)
    .get();

  const partners = partnersSnap.docs.map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      name: data["name"],
      type: data["type"],
      logoUrl: data["logoUrl"] ?? null,
      contactEmail: data["contactEmail"] ?? null,
    };
  });

  return NextResponse.json({ partners });
}
