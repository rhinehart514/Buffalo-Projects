import { recordRequest } from "@/exchanges/http";
import { buildJson } from "@/lib/http/response";
import { acceptInvite } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ token: string }>;
}

/** POST /api/teams/join/[token]: join with the link a teammate sent. */
export function POST(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { token } = await params;
    return buildJson({ team: await acceptInvite(token, uid) });
  });
}
