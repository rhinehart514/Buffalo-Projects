import { linkMoveSchema } from "@/exchanges/contracts";
import { ExchangeRuleError, linkView } from "@/exchanges/core";
import { senderName } from "@/exchanges/http";
import { exchangeForLink, linkMove } from "@/exchanges/store";
import { parseJsonBody } from "@/lib/http/body";
import { jsonResponse } from "@/lib/http/response";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Params {
  params: Promise<{ token: string }>;
}

const GONE = {
  error:
    "This link has expired or was never issued. Ask whoever sent it for a new one.",
};

/** A project shared the old way: projects are shared by /s/ links now. */
const RETIRED = { error: "This link is no longer active." };

/** GET /api/exchanges/:token: what the other side is being asked, and what they can do. */
export async function GET(request: Request, { params }: Params) {
  const limited = await enforce(
    "api.exchange-link-read",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const linked = await exchangeForLink((await params).token);
  if (!linked) {
    return jsonResponse(GONE, { status: 404 });
  }
  if (linked.exchange.kind === "share") {
    return jsonResponse(RETIRED, { status: 410 });
  }
  return jsonResponse(linkView(linked.exchange, await senderName(linked.uid)));
}

/** POST /api/exchanges/:token: the other side answers, signs, declines or confirms payment. */
export async function POST(request: Request, { params }: Params) {
  const limited = await enforce(
    "api.exchange-link-move",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const input = await parseJsonBody(request, linkMoveSchema).catch(() => null);
  if (!input) {
    return jsonResponse({ error: "Invalid request" }, { status: 400 });
  }
  const { token } = await params;
  if ((await exchangeForLink(token))?.exchange.kind === "share") {
    return jsonResponse(RETIRED, { status: 410 });
  }
  try {
    const linked = await linkMove(token, input);
    if (!linked) {
      return jsonResponse(GONE, { status: 404 });
    }
    return jsonResponse(
      linkView(linked.exchange, await senderName(linked.uid)),
    );
  } catch (problem) {
    if (problem instanceof ExchangeRuleError) {
      return jsonResponse({ error: problem.message }, { status: 409 });
    }
    throw problem;
  }
}
