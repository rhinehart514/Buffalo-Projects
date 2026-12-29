import {
  type Answer,
  type teamTableAnswerSchema,
  recordIdSchema,
} from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { renameTeamInputSchema } from "@/teams/contracts";
import { deleteTeam, renameTeam } from "@/teams/store";
import { readTeamNames, readTeamTable } from "@/teams/tableStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const fieldsSchema = z.literal("names").nullable();

interface RouteContext {
  params: Promise<{ teamId: string }>;
}

/**
 * GET /api/teams/:id[?grouping=]: the team's table. Its projects with their
 * readings, the columns it defined (values shown as whoever wrote them), its
 * saved views, and how many projects it is really working on. For its
 * people, and their agents with the team scope. With ?fields=names, only its
 * people's names and its projects' ids, which is all the Projects board needs.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const teamId = recordIdSchema.parse((await context.params).teamId);
    const query = new URL(request.url).searchParams;
    if (fieldsSchema.parse(query.get("fields"))) {
      return buildJson(await readTeamNames(adminDb, grant, teamId, new Date()));
    }
    const grouping = query.get("grouping");
    return buildJson(
      (await readTeamTable(adminDb, grant, teamId, new Date(), {
        groupingId: grouping ? recordIdSchema.parse(grouping) : undefined,
      })) satisfies Answer<typeof teamTableAnswerSchema>,
    );
  });
}

/** PATCH /api/teams/:id { name }: an owner renames the team. */
export function PATCH(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      const { name } = await readRecordBody(request, renameTeamInputSchema);
      return buildJson({
        team: await renameTeam(adminDb, grant.principalId, teamId, name),
      });
    },
    { personOnly: true },
  );
}

/** DELETE /api/teams/:id: an owner deletes the team; its projects go back to their owners. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      await deleteTeam(adminDb, grant.principalId, teamId);
      return buildJson({ deleted: true });
    },
    { personOnly: true },
  );
}
