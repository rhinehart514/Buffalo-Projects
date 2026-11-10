import { siteUrl } from "@/agentDelegation/repositoryTasks";
import { recordRequest } from "@/exchanges/http";
import { createLink } from "@/exchanges/store";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/builder/exchanges/:id/link: a link to hand to the other side. */
export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return recordRequest(request, async (uid) => {
    const token = await createLink(uid, (await params).id);
    return buildJson({ url: `${siteUrl()}/x/${token}` }, 201);
  });
}
