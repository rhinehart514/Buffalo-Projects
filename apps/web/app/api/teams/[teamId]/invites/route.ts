import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { inviteInputSchema } from "@/teams/contracts";
import { makeInvite, pendingInvites, revokeInvite } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ teamId: string }>;
}

const inviteIdSchema = z.string().regex(/^[a-f0-9]{64}$/u);

/** GET /api/teams/:id/invites: an owner's list of invites still waiting. Never a token. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      return buildJson({
        invites: await pendingInvites(
          adminDb,
          grant.principalId,
          teamId,
          new Date(),
        ),
      });
    },
    { personOnly: true },
  );
}

/**
 * POST /api/teams/:id/invites { label? }: an owner makes an invite for one
 * person, good once for two weeks. The token is shown this once; the owner
 * sends the link themselves. They're on the team only when they accept it.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      const { label } = await readRecordBody(request, inviteInputSchema);
      return buildJson(
        await makeInvite(adminDb, grant.principalId, teamId, label, new Date()),
        201,
      );
    },
    { personOnly: true },
  );
}

/** DELETE /api/teams/:id/invites?id=: an owner takes an invite back. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      const inviteId = inviteIdSchema.parse(
        new URL(request.url).searchParams.get("id"),
      );
      await revokeInvite(adminDb, grant.principalId, teamId, inviteId);
      return buildJson({ revoked: true });
    },
    { personOnly: true },
  );
}
