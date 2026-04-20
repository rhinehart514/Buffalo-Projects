import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;

export async function POST(request: Request) {
  const decoded = await requireRole(request, "admin");
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    id?: string;
    name?: string;
    city?: string;
    region?: string;
    website?: string;
    logoUrl?: string;
    isFlagship?: boolean;
    forkedFrom?: string;
    playbookVersion?: string;
    initialOrganizerUids?: string[];
  };

  if (!body.id || !SLUG_REGEX.test(body.id)) {
    return NextResponse.json(
      {
        error:
          "id must be a valid slug (3-64 chars, lowercase alphanumeric and hyphens)",
      },
      { status: 400 },
    );
  }

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  if (!body.city?.trim()) {
    return NextResponse.json({ error: "city is required" }, { status: 400 });
  }

  const existingSnap = await adminDb.collection("chapters").doc(body.id).get();
  if (existingSnap.exists) {
    return NextResponse.json(
      { error: "Chapter with this id already exists" },
      { status: 409 },
    );
  }

  const organizerUids = body.initialOrganizerUids ?? [];
  if (organizerUids.length === 0) {
    return NextResponse.json(
      { error: "At least one organizer is required" },
      { status: 400 },
    );
  }

  const chapter = {
    id: body.id,
    name: body.name.trim(),
    city: body.city.trim(),
    region: body.region?.trim() ?? null,
    website: body.website?.trim() ?? null,
    logoUrl: body.logoUrl ?? null,
    isFlagship: body.isFlagship ?? false,
    forkedFrom: body.forkedFrom ?? null,
    playbookVersion: body.playbookVersion ?? "v1.0.0",
    organizerUids,
    certification: "chapter-unverified",
    status: "active",
    stats: {
      totalBuilders: 0,
      totalAlumni: 0,
    },
    startedAt: FieldValue.serverTimestamp(),
    createdAt: FieldValue.serverTimestamp(),
  };

  await adminDb.collection("chapters").doc(body.id).set(chapter);

  return NextResponse.json(
    { chapter: { ...chapter, id: body.id } },
    { status: 201 },
  );
}
