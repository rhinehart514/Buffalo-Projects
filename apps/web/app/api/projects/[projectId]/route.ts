import { projectPatchSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { RecordRuleBroken } from "@/projectRecord/core";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { readJoinAsks } from "@/projectRecord/joins";
import { readPeople } from "@/projectRecord/people";
import { readProjectReadings } from "@/projectRecord/readings";
import { deleteProject, readBrief, updateProject } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * GET /api/projects/:id: the record (state, sources, recent events, people,
 * who asked to join) and its measures over twelve weeks, read only from
 * evidence its connected sources wrote.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const now = new Date();
    const [brief, measures] = await Promise.all([
      readBrief(adminDb, grant, projectId, now),
      readProjectReadings(adminDb, grant, projectId, now),
    ]);
    const people = await readPeople([
      ...brief.project.memberIds,
      ...brief.recent.flatMap((event) =>
        event.holderId ? [event.holderId] : [],
      ),
    ]);
    // Who asked to join shows to its owners and their agents; a viewer sees none.
    const joinAsks = await readJoinAsks(adminDb, grant, projectId).then(
      (read) => read.asks,
      (error: Error) => {
        if (error instanceof RecordRuleBroken) {
          return [];
        }
        throw error;
      },
    );
    return buildJson({ ...brief, people, joinAsks, measures });
  });
}

/** PATCH /api/projects/:id { expectedRevision, name?, line?, status?, visibility? } */
export function PATCH(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const patch = await readRecordBody(request, projectPatchSchema);
    return buildJson({
      project: await updateProject(
        adminDb,
        grant,
        projectId,
        patch,
        new Date(),
      ),
    });
  });
}

/**
 * DELETE /api/projects/:id: an owner removes the project, its sources (so
 * they can be attached again) and its events. A person's act, never a key's.
 */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const projectId = recordIdSchema.parse((await context.params).projectId);
      await deleteProject(adminDb, grant, projectId);
      return buildJson({ ok: true });
    },
    { personOnly: true },
  );
}
