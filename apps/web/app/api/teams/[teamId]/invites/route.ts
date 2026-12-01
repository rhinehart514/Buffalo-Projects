import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { linkOrigin } from "@/lib/http/linkOrigin";
import { buildJson } from "@/lib/http/response";
import {
  inviteInputSchema,
  revokeInviteInputSchema,
  type TeamInviteLine,
} from "@/teams/contracts";
import { createInvite, listInvites, revokeInvite } from "@/teams/store";
import { teamView } from "@/teams/view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string }>;
}

const joinUrl = (request: Request, token: string) =>
  `${linkOrigin(request)}/app/team/join/${token}`;

/** GET /api/teams/[teamId]/invites: the links still waiting to be used. Owner only. */
export function GET(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { teamId } = await params;
    const waiting = await listInvites(teamId, uid);
    const { members } = await teamView(teamId, uid);
    const names = new Map(members.map((member) => [member.uid, member.name]));
    const lines: TeamInviteLine[] = waiting.map((invite) => ({
      token: invite.token,
      url: joinUrl(request, invite.token),
      label: invite.label,
      invitedBy: names.get(invite.invitedBy) ?? "Someone who left",
      createdAt: invite.createdAt,
      expiresAt: invite.expiresAt,
    }));
    return buildJson({ invites: lines });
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
        url: joinUrl(request, invite.token),
        expiresAt: invite.expiresAt,
      },
      201,
    );
  });
}

/** DELETE /api/teams/[teamId]/invites: end one link before it is used. Owner only. */
export function DELETE(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { teamId } = await params;
    const { token } = await readBuildBody(request, revokeInviteInputSchema);
    await revokeInvite(teamId, uid, token);
    return buildJson({ revoked: true });
  });
}
