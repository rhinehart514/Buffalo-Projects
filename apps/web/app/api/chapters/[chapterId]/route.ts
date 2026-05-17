import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getChapter } from "@/services/chapterService";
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

  const chapter = await getChapter(chapterId);
  if (!chapter) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  if (chapter.status !== "active") {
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
      id: chapter.id,
      name: chapter.name,
      city: chapter.city,
      region: chapter.region ?? null,
      website: chapter.website ?? null,
      logoUrl: chapter.logoUrl ?? null,
      isFlagship: chapter.isFlagship,
      certification: chapter.certification,
      stats: chapter.stats ?? { totalBuilders: 0, totalAlumni: 0 },
    },
    cohorts,
  });
}
