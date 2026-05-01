import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { getChapter, updateChapter } from "@/services/chapterService";

interface Params {
  params: Promise<{ chapterId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const chapter = await getChapter(chapterId);
  if (!chapter) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  return NextResponse.json({ chapter });
}

export async function PATCH(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const chapter = await getChapter(chapterId);
  if (!chapter) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    name?: string;
    city?: string;
    region?: string;
    website?: string;
    logoUrl?: string;
    playbookVersion?: string;
  };

  const hasUpdates = Object.values(body).some((v) => v !== undefined);
  if (!hasUpdates) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  await updateChapter(chapterId, body);

  const updated = await getChapter(chapterId);
  return NextResponse.json({ chapter: updated });
}
