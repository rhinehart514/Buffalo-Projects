import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { moveProjectIn, takeProjectOut } from "@/teams/tableStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ teamId: string; projectId: string }>;
}

async function ids(context: RouteContext) {
  const params = await context.params;
  return {
    teamId: recordIdSchema.parse(params.teamId),
    projectId: recordIdSchema.parse(params.projectId),
  };
}

/** PUT /api/teams/:id/projects/:projectId: an owner of the project, on the team, puts it in. */
export function PUT(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const { teamId, projectId } = await ids(context);
      await moveProjectIn(adminDb, grant, teamId, projectId, new Date());
      return buildJson({ inTeam: true });
    },
    { personOnly: true },
  );
}

/** DELETE /api/teams/:id/projects/:projectId: its owner takes it out, or a team owner hands it back. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const { teamId, projectId } = await ids(context);
      await takeProjectOut(adminDb, grant, teamId, projectId);
      return buildJson({ inTeam: false });
    },
    { personOnly: true },
  );
}
