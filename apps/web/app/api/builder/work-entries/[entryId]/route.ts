import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { deleteWorkEntry, updateWorkEntry } from "@/services/workEntryService";

/**
 * PUT/PATCH /api/builder/work-entries/[entryId]
 * Update owner-editable fields on a work entry.
 */
async function handle(
  request: Request,
  { params }: { params: Promise<{ entryId: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { entryId } = await params;

  const body = (await request.json()) as {
    title?: string;
    annotation?: string;
    projectId?: string | null;
    visibility?: "public" | "private";
  };

  const updates: {
    title?: string;
    annotation?: string;
    projectId?: string | null;
    visibility?: "public" | "private";
  } = {};
  if (body.title !== undefined) {
    const title = body.title.trim().slice(0, 200);
    if (title) {
      updates.title = title;
    }
  }
  if (body.annotation !== undefined) {
    updates.annotation = body.annotation.slice(0, 4000);
  }
  if (body.projectId === null || body.projectId === "") {
    updates.projectId = null;
  } else if (typeof body.projectId === "string") {
    const projectId = body.projectId.trim();
    if (projectId) {
      updates.projectId = projectId;
    }
  }
  if (body.visibility === "public" || body.visibility === "private") {
    updates.visibility = body.visibility;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields to update" },
      { status: 400 },
    );
  }

  await updateWorkEntry(decoded.uid, entryId, updates);
  return NextResponse.json({ ok: true });
}

export const PUT = handle;
export const PATCH = handle;

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ entryId: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { entryId } = await params;
  await deleteWorkEntry(decoded.uid, entryId);
  return new NextResponse(null, { status: 204 });
}
