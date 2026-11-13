import { z } from "zod";

import { askFromShare } from "@/exchanges/store";
import { parseJsonBody } from "@/lib/http/body";
import { linkOrigin } from "@/lib/http/linkOrigin";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({ question: z.string().trim().min(1).max(300) });

/** POST /api/exchanges/:token/ask: the reader asks the sender about the project. */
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
  const asked = await askFromShare((await params).token, body.question);
  if (asked === null) {
    return jsonResponse(
      { error: "This link has expired or was never issued." },
      { status: 404 },
    );
  }
  if (asked === "full") {
    return jsonResponse(
      { error: "They have a lot of questions waiting. Try again later." },
      { status: 429 },
    );
  }
  return jsonResponse(
    { url: `${linkOrigin(request)}/x/${asked.returnToken}` },
    { status: 201 },
  );
}
