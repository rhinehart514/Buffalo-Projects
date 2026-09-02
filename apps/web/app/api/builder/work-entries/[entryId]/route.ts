import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { verifyAuth } from "@/lib/auth";
import {
  deleteWorkEntry,
  updateWorkEntry,
  workEntryUpdateRequestSchema,
} from "@/services/workEntryService";

/**
 * PUT/PATCH /api/builder/work-entries/[entryId]
 * Update owner-editable fields on a work entry.
 */
async function handle(
  request: Request,
  { params }: { params: Promise<{ entryId: string }> },
) {
  const decoded = await verifyAuth(request, { requireBuilder: true });
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { entryId } = await params;

  let body;
  try {
    body = workEntryUpdateRequestSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Work entry update is invalid" },
      { status: 400 },
    );
  }

  const updates = {
    ...body,
    ...(body.projectId === "" ? { projectId: null } : {}),
  };

  try {
    await updateWorkEntry(decoded.uid, entryId, updates);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Work entry update is invalid" },
        { status: 400 },
      );
    }
    throw error;
  }
}

export const PUT = handle;
export const PATCH = handle;

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ entryId: string }> },
) {
  const decoded = await verifyAuth(request, { requireBuilder: true });
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { entryId } = await params;
  await deleteWorkEntry(decoded.uid, entryId);
  return new NextResponse(null, { status: 204 });
}
