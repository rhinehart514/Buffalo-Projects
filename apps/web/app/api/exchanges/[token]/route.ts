import { linkMoveSchema } from "@/exchanges/contracts";
import { ExchangeRuleError, linkView } from "@/exchanges/core";
import { senderName } from "@/exchanges/http";
import { canPassOn, sharedProject } from "@/exchanges/sharedProject";
import { exchangeForLink, linkMove } from "@/exchanges/store";
import { parseJsonBody } from "@/lib/http/body";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Params {
  params: Promise<{ token: string }>;
}

const GONE = { error: "This link has expired or was never issued." };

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
  const view = linkView(linked.exchange, await senderName(linked.uid));
  // Another kind, or a share its sender stopped: nothing of a project.
  if (linked.exchange.kind !== "share" || view.ended) {
    return jsonResponse(view);
  }
  // A shared project carries its own facts; a read failure still opens the page.
  const project = await sharedProject(
    linked.uid,
    linked.exchange,
    Date.now(),
  ).catch(() => null);
  // The owner made it private, or took this reader off it.
  if (project === "closed") {
    return jsonResponse(GONE, { status: 404 });
  }
  return jsonResponse({
    ...view,
    project,
    canPassOn:
      view.canAsk &&
      (await canPassOn(linked.uid, linked.exchange).catch(() => false)),
  });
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
  try {
    const linked = await linkMove((await params).token, input);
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
