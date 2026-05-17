import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import {
  listCohorts,
  createCohort,
  slugExistsInChapter,
} from "@/services/cohortService";
import { adminDb } from "@/services/firebaseAdmin";
import type { Track } from "@/types/accelerator";

interface Params {
  params: Promise<{ chapterId: string }>;
}

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
const VALID_TRACKS: Track[] = ["builder", "creator", "explorer", "operator"];

export async function GET(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohorts = await listCohorts(chapterId);

  return NextResponse.json({ cohorts });
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    name?: string;
    slug?: string;
    startDate?: string;
    endDate?: string;
    weeks?: number;
    tracks?: string[];
    podSize?: number;
    demoDay?: { date?: string; venue?: string; capacity?: number };
    description?: string;
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  if (!body.slug || !SLUG_REGEX.test(body.slug)) {
    return NextResponse.json(
      { error: "slug must be a valid slug (3-64 chars)" },
      { status: 400 },
    );
  }

  if (!body.startDate || !body.endDate) {
    return NextResponse.json(
      { error: "startDate and endDate are required" },
      { status: 400 },
    );
  }

  const startDate = new Date(body.startDate);
  const endDate = new Date(body.endDate);

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
  }

  if (startDate >= endDate) {
    return NextResponse.json(
      { error: "startDate must be before endDate" },
      { status: 400 },
    );
  }

  const slugExists = await slugExistsInChapter(chapterId, body.slug);
  if (slugExists) {
    return NextResponse.json(
      { error: "A cohort with this slug already exists in this chapter" },
      { status: 409 },
    );
  }

  const tracks = (body.tracks ?? ["builder"]).filter((t): t is Track =>
    VALID_TRACKS.includes(t as Track),
  );

  const cohort = await createCohort({
    chapterId,
    name: body.name.trim(),
    slug: body.slug,
    startDate,
    endDate,
    weeks: body.weeks ?? 5,
    tracks,
    podSize: body.podSize ?? 4,
    description: body.description?.trim(),
    createdBy: decoded.uid,
  });

  const cohortRef = adminDb.collection("cohorts").doc(cohort.id);

  if (body.demoDay?.date) {
    const demoDayDate = new Date(body.demoDay.date);
    if (!isNaN(demoDayDate.getTime())) {
      await cohortRef
        .collection("demoDay")
        .doc("config")
        .set({
          cohortId: cohortRef.id,
          scheduledAt: demoDayDate,
          venue: body.demoDay.venue ?? null,
          capacity: body.demoDay.capacity ?? null,
          agenda: [],
          employerInvites: [],
          updatedAt: FieldValue.serverTimestamp(),
        });
    }
  }

  return NextResponse.json({ cohort }, { status: 201 });
}
