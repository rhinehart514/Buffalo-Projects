import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { createCohort, listCohorts } from "@/services/cohortService";
import type { Track } from "@/types/accelerator";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const cohorts = await listCohorts();
    return NextResponse.json({ cohorts });
  } catch (err) {
    console.error("Error listing cohorts:", err);
    return NextResponse.json(
      { error: "Failed to list cohorts" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      slug?: string;
      startDate?: string;
      endDate?: string;
      weeks?: number;
      tracks?: Track[];
      description?: string;
    };

    if (!body.name || !body.slug || !body.startDate || !body.endDate) {
      return NextResponse.json(
        { error: "name, slug, startDate, and endDate are required" },
        { status: 400 },
      );
    }

    const cohort = await createCohort({
      name: body.name,
      slug: body.slug.toLowerCase().replace(/[^a-z0-9-]/g, ""),
      status: "upcoming",
      startDate: new Date(body.startDate),
      endDate: new Date(body.endDate),
      weeks: body.weeks ?? 5,
      tracks: body.tracks ?? ["builder", "operator"],
      description: body.description,
    });

    return NextResponse.json({ cohort }, { status: 201 });
  } catch (err) {
    console.error("Error creating cohort:", err);
    return NextResponse.json(
      { error: "Failed to create cohort" },
      { status: 500 },
    );
  }
}
