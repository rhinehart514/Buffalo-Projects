import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { memberRoleInputSchema } from "@/teams/contracts";
import { leaveTeam, setMemberRole } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ teamId: string; uid: string }>;
}

async function ids(context: RouteContext) {
  const params = await context.params;
  return {
    teamId: recordIdSchema.parse(params.teamId),
    uid: recordIdSchema.parse(params.uid),
  };
}

/** PATCH /api/teams/:id/members/:uid { role }: an owner makes someone an owner or a member. */
export function PATCH(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const { teamId, uid } = await ids(context);
      const { role } = await readRecordBody(request, memberRoleInputSchema);
      await setMemberRole(adminDb, grant.principalId, teamId, uid, role);
      return buildJson({ role });
    },
    { personOnly: true },
  );
}

/**
 * DELETE /api/teams/:id/members/:uid: you leave (your own uid), or an owner
 * takes someone off. Their access to the table, and their agents', ends at once.
 */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const { teamId, uid } = await ids(context);
      return buildJson(
        await leaveTeam(adminDb, grant.principalId, teamId, uid),
      );
    },
    { personOnly: true },
  );
}
