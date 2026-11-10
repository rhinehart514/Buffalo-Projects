import { siteUrl } from "@/agentDelegation/repositoryTasks";
import { getBuilder } from "@/builders/service";
import { incomingQuestionSchema } from "@/exchanges/contracts";
import { askThroughLink, ownerForAskLink } from "@/exchanges/store";
import { parseJsonBody } from "@/lib/http/body";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Params {
  params: Promise<{ token: string }>;
}

const GONE = { error: "This link no longer works. Ask them for a new one." };

/** GET /api/questions/:token: whose link this is. Nothing else about them. */
export async function GET(request: Request, { params }: Params) {
  const limited = await enforce(
    "api.exchange-link-read",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const uid = await ownerForAskLink((await params).token);
  if (!uid) {
    return jsonResponse(GONE, { status: 404 });
  }
  return jsonResponse({
    name: (await getBuilder(uid))?.name?.trim() || "Someone in Buffalo",
  });
}

/** POST /api/questions/:token: put one question to them. */
export async function POST(request: Request, { params }: Params) {
  const limited = await enforce(
    "api.exchange-link-move",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const input = await parseJsonBody(request, incomingQuestionSchema).catch(
    () => null,
  );
  if (!input) {
    return jsonResponse({ error: "Invalid request" }, { status: 400 });
  }
  const asked = await askThroughLink((await params).token, input);
  if (asked === null) {
    return jsonResponse(GONE, { status: 404 });
  }
  if (asked === "full") {
    return jsonResponse(
      { error: "They have a lot of questions waiting. Try again later." },
      { status: 429 },
    );
  }
  return jsonResponse(
    { url: `${siteUrl()}/x/${asked.returnToken}` },
    { status: 201 },
  );
}
