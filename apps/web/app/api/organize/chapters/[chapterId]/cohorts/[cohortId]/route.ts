import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import {
  getCohort,
  updateCohort,
  deleteCohort,
} from "@/services/cohortService";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohort = await getCohort(cohortId);
  if (!cohort || cohort.chapterId !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  return NextResponse.json({ cohort });
}

export async function PATCH(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const existing = await getCohort(cohortId);
  if (!existing || existing.chapterId !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    name?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    weeks?: number;
    podSize?: number;
  };

  const updates: Record<string, unknown> = {};

  if (body.name !== undefined) {
    updates["name"] = body.name.trim();
  }
  if (body.description !== undefined) {
    updates["description"] = body.description?.trim() || null;
  }
  if (body.startDate !== undefined) {
    const d = new Date(body.startDate);
    if (!isNaN(d.getTime())) {
      updates["startDate"] = d;
    }
  }
  if (body.endDate !== undefined) {
    const d = new Date(body.endDate);
    if (!isNaN(d.getTime())) {
      updates["endDate"] = d;
    }
  }
  if (body.weeks !== undefined) {
    updates["weeks"] = body.weeks;
  }
  if (body.podSize !== undefined) {
    updates["podSize"] = Math.min(Math.max(body.podSize, 3), 6);
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  await updateCohort(cohortId, updates);

  const updated = await getCohort(cohortId);
  return NextResponse.json({ cohort: updated });
}

export async function DELETE(request: Request, { params }: Params) {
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
      { error: "Only upcoming cohorts can be deleted" },
      { status: 400 },
    );
  }

  if (cohort.builderIds.length > 0) {
    return NextResponse.json(
      { error: "Cannot delete cohort with enrolled builders" },
      { status: 400 },
    );
  }

  await deleteCohort(cohortId);

  return new NextResponse(null, { status: 204 });
}
