import { NextResponse } from "next/server";
import { z, ZodError } from "zod";

import { verifyBuilderSubject } from "@/lib/networkAuth";
import { scheduleSkillRefresh } from "@/projects/skills/server";
import {
  WorkEntryAccessError,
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
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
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
    scheduleSkillRefresh(decoded.uid);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof WorkEntryAccessError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (z.object({ code: z.literal(5) }).safeParse(error).success) {
      return NextResponse.json(
        { error: "Work entry not found" },
        { status: 404 },
      );
    }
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
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { entryId } = await params;
  try {
    await deleteWorkEntry(decoded.uid, entryId);
  } catch (error) {
    if (error instanceof WorkEntryAccessError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid work entry identifier" },
        { status: 400 },
      );
    }
    throw error;
  }
  scheduleSkillRefresh(decoded.uid);
  return new NextResponse(null, { status: 204 });
}
