import { workEntryUpdateRequestSchema } from "@buffalo/schema";
import { z, ZodError } from "zod";

import { readJsonBody } from "@/lib/http/body";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { jsonResponse, nextResponse } from "@/lib/http/response";
import { scheduleSkillRefresh } from "@/projects/skills/server";
import {
  WorkEntryAccessError,
  deleteWorkEntry,
  updateWorkEntry,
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
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  const { entryId } = await params;

  let body;
  try {
    body = workEntryUpdateRequestSchema.parse(await readJsonBody(request));
  } catch {
    return jsonResponse(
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
    return jsonResponse({ ok: true });
  } catch (error) {
    if (error instanceof WorkEntryAccessError) {
      return jsonResponse({ error: error.message }, { status: error.status });
    }
    if (z.object({ code: z.literal(5) }).safeParse(error).success) {
      return jsonResponse({ error: "Work entry not found" }, { status: 404 });
    }
    if (error instanceof ZodError) {
      return jsonResponse(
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
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  const { entryId } = await params;
  try {
    await deleteWorkEntry(decoded.uid, entryId);
  } catch (error) {
    if (error instanceof WorkEntryAccessError) {
      return jsonResponse({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return jsonResponse(
        { error: "Invalid work entry identifier" },
        { status: 400 },
      );
    }
    throw error;
  }
  scheduleSkillRefresh(decoded.uid);
  return nextResponse(null, { status: 204 });
}
