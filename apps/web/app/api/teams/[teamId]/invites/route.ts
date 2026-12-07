import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { linkOrigin } from "@/lib/http/linkOrigin";
import { buildJson } from "@/lib/http/response";
import { inviteInputSchema } from "@/teams/contracts";
import { createInvite, pendingInvites } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string }>;
}

/** GET /api/teams/[teamId]/invites: the invites still waiting, without their links. Members only. */
export function GET(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { teamId } = await params;
    return buildJson({ invites: await pendingInvites(teamId, uid) });
  });
}

/** POST /api/teams/[teamId]/invites: a link to send yourself. Nothing is emailed. */
export function POST(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { teamId } = await params;
    const input = await readBuildBody(request, inviteInputSchema);
    const invite = await createInvite(teamId, uid, input.label);
    return buildJson(
      {
        url: `${linkOrigin(request)}/app/team/join/${invite.token}`,
        expiresAt: invite.expiresAt,
      },
      201,
    );
  });
}
