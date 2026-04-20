import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;
  if (cohortData["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  return NextResponse.json(
    { error: "Operator Agent pod proposal not yet implemented" },
    { status: 501 },
  );
}
