import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { chapterExists, createChapter } from "@/services/chapterService";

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

  if (await chapterExists(body.id)) {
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

  const chapter = await createChapter({
    id: body.id,
    name: body.name,
    city: body.city,
    region: body.region,
    website: body.website,
    logoUrl: body.logoUrl,
    isFlagship: body.isFlagship,
    forkedFrom: body.forkedFrom,
    playbookVersion: body.playbookVersion,
    organizerUids,
  });

  return NextResponse.json({ chapter }, { status: 201 });
}
