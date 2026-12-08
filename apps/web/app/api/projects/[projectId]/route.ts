import { projectPatchSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { RecordRuleBroken } from "@/projectRecord/core";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { readJoinAsks } from "@/projectRecord/joins";
import { readPeople } from "@/projectRecord/people";
import { deleteProject, readBrief, updateProject } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** GET /api/projects/:id: the brief (state, sources, open loops, recent events, who asked to join). */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const brief = await readBrief(adminDb, grant, projectId, new Date());
    const people = await readPeople([
      ...brief.project.memberIds,
      ...brief.recent.flatMap((event) =>
        event.holderId ? [event.holderId] : [],
      ),
      ...brief.openLoops.flatMap((loop) =>
        loop.openedBy.kind === "person"
          ? [loop.openedBy.id]
          : loop.openedBy.kind === "agent"
            ? [loop.openedBy.holderId]
            : [],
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
    return buildJson({ ...brief, people, joinAsks });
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
