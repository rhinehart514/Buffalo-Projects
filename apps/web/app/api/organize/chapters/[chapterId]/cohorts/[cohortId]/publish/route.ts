import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { getCohort, updateCohort } from "@/services/cohortService";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohort = await getCohort(cohortId);
  if (!cohort || cohort.chapterId !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  if (cohort.status !== "upcoming") {
    return NextResponse.json(
      { error: "Only upcoming cohorts can be published" },
      { status: 400 },
    );
  }

  if (cohort.builderIds.length === 0) {
    return NextResponse.json(
      { error: "Cannot publish cohort with no enrolled builders" },
      { status: 400 },
    );
  }

  const fourteenDaysFromNow = new Date();
  fourteenDaysFromNow.setDate(fourteenDaysFromNow.getDate() + 14);

  if (cohort.startDate > fourteenDaysFromNow) {
    return NextResponse.json(
      { error: "Cannot publish cohort more than 14 days before start date" },
      { status: 400 },
    );
  }

  await updateCohort(cohortId, {
    status: "active",
    publishedAt: new Date(),
  });

  return NextResponse.json({ success: true });
}
