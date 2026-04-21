import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const { chapterId } = await params;

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const data = chapterSnap.data() as Record<string, unknown>;

  if (data["status"] !== "active") {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const cohortsSnap = await adminDb
    .collection("cohorts")
    .where("chapterId", "==", chapterId)
    .where("status", "in", ["active", "completed"])
    .orderBy("startDate", "desc")
    .limit(10)
    .get();

  const cohorts = cohortsSnap.docs.map((d) => {
    const cData = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      name: cData["name"],
      slug: cData["slug"],
      status: cData["status"],
    };
  });

  return NextResponse.json({
    chapter: {
      id: chapterSnap.id,
      name: data["name"],
      city: data["city"],
      region: data["region"] ?? null,
      website: data["website"] ?? null,
      logoUrl: data["logoUrl"] ?? null,
      isFlagship: data["isFlagship"] ?? false,
      certification: data["certification"] ?? "chapter-unverified",
      stats: data["stats"] ?? { totalBuilders: 0, totalAlumni: 0 },
    },
    cohorts,
  });
}
