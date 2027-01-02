import {
  type addedAnswerSchema,
  type Answer,
  type projectAnswerSchema,
  projectPatchSchema,
  recordIdSchema,
} from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readAdded } from "@/projectRecord/addedStore";
import { projectCardsOpen, readOwnCard } from "@/projectRecord/cards";
import { RecordRuleBroken } from "@/projectRecord/core";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { readJoinAsks } from "@/projectRecord/joins";
import { readLineage } from "@/projectRecord/lineage";
import { readPeople } from "@/projectRecord/people";
import { readPhotos } from "@/projectRecord/photoStore";
import { readProjectReadings } from "@/projectRecord/readings";
import { readStarters } from "@/projectRecord/starterStore";
import { deleteProject, readBrief, updateProject } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * GET /api/projects/:id: the record (state, sources, recent events, people,
 * who asked to join), its measures over twelve weeks and skeleton slots, read
 * only from evidence its connected sources wrote, and its lineage (what it
 * was forked from, what was forked from it), and the jobs, events, funding
 * and dated photos its people added. With PROJECT_CARDS_OPEN=1 only,
 * its card.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const now = new Date();
    const [brief, measures, lineage, added, photos, card] = await Promise.all([
      readBrief(adminDb, grant, projectId, now),
      // The project's people and their agents: private sources count.
      readProjectReadings(adminDb, grant, projectId, now, {
        privateSources: true,
      }),
      readLineage(adminDb, grant, projectId),
      readAdded(adminDb, grant, projectId, now),
      readPhotos(adminDb, grant, projectId),
      projectCardsOpen() ? readOwnCard(adminDb, grant, projectId) : undefined,
    ]);
    const starters = await readStarters(adminDb, [brief.project]);
    const people = await readPeople([
      ...brief.project.memberIds,
      ...brief.recent.flatMap((event) =>
        event.holderId ? [event.holderId] : [],
      ),
      ...photos.map((photo) => photo.addedBy),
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
    const read = {
      ...brief,
      people,
      // Who can take people off it and delete it.
      starter: starters.get(projectId) ?? null,
      joinAsks,
      measures,
      lineage,
      added: added satisfies readonly Answer<typeof addedAnswerSchema>[],
      photos,
    };
    // Off, the key is absent: nothing says cards exist.
    return buildJson(
      card === undefined
        ? (read satisfies Answer<typeof projectAnswerSchema>)
        : { ...read, card },
    );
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
 * DELETE /api/projects/:id: whoever started it removes the project, its sources (so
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
