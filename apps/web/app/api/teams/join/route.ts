import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { joinInputSchema, teamTokenSchema } from "@/teams/contracts";
import { joinPreview, joinTeam } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/teams/join?token=: the team a link is for, and whether you're on it. */
export function GET(request: Request) {
  return recordRoute(
    request,
    async (grant) => {
      const token = teamTokenSchema.parse(
        new URL(request.url).searchParams.get("token"),
      );
      return buildJson(
        await joinPreview(adminDb, grant.principalId, token, new Date()),
      );
    },
    { personOnly: true },
  );
}

/** POST /api/teams/join { token }: you say yes, by an invite or the team's join link. */
export function POST(request: Request) {
  return recordRoute(
    request,
    async (grant) => {
      const { token } = await readRecordBody(request, joinInputSchema);
      return buildJson(
        await joinTeam(adminDb, grant.principalId, token, new Date()),
      );
    },
    { personOnly: true },
  );
}
