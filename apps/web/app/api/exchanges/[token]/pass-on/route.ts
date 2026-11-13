import { z } from "zod";

import { canPassOn } from "@/exchanges/sharedProject";
import { exchangeForLink, passOnShare } from "@/exchanges/store";
import { parseJsonBody } from "@/lib/http/body";
import { linkOrigin } from "@/lib/http/linkOrigin";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({ to: z.string().trim().min(1).max(160) });
const GONE = { error: "This link has expired or was never issued." };

/**
 * POST /api/exchanges/:token/pass-on: the reader passes the project to
 * someone else, who gets a link of their own. Refused when the owner keeps
 * the project to a team.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const limited = await enforce(
    "api.exchange-link-move",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const body = await parseJsonBody(request, bodySchema).catch(() => null);
  if (!body) {
    return jsonResponse({ error: "Invalid request" }, { status: 400 });
  }
  const { token } = await params;
  const linked = await exchangeForLink(token);
  if (!linked || !(await canPassOn(linked.uid, linked.exchange))) {
    return jsonResponse(GONE, { status: 404 });
  }
  const passed = await passOnShare(token, body.to);
  if (passed === null) {
    return jsonResponse(GONE, { status: 404 });
  }
  if (passed === "full") {
    return jsonResponse(
      { error: "You’ve passed this on as many times as one link allows." },
      { status: 429 },
    );
  }
  return jsonResponse(
    { url: `${linkOrigin(request)}/x/${passed.token}` },
    { status: 201 },
  );
}
