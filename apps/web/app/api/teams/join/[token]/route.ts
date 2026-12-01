import { recordRequest } from "@/exchanges/http";
import { buildJson } from "@/lib/http/response";
import { acceptInvite } from "@/teams/store";
import { describeInvite } from "@/teams/view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ token: string }>;
}

/**
 * GET /api/teams/join/[token]: whose team and who asked, for a person the
 * beta still stops. Holding the link is the only authority needed; 404 once
 * it is spent, revoked or run out.
 */
export async function GET(_request: Request, { params }: Context) {
  const { token } = await params;
  const from = await describeInvite(token);
  return from
    ? buildJson(from)
    : buildJson({ error: "This invite has ended" }, 404);
}

/** POST /api/teams/join/[token]: join with the link a teammate sent. */
export function POST(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { token } = await params;
    return buildJson({ team: await acceptInvite(token, uid) });
  });
}
