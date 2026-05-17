import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { deleteWorkEntry, updateWorkEntry } from "@/services/workEntryService";

/**
 * PUT/PATCH /api/builder/work-entries/[entryId]
 * Update annotation or visibility on a work entry.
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
    annotation?: string;
    visibility?: "public" | "private";
  };

  const updates: { annotation?: string; visibility?: "public" | "private" } =
    {};
  if (body.annotation !== undefined) {
    updates.annotation = body.annotation.slice(0, 4000);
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
