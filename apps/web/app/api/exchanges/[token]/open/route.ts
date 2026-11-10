import { openShare } from "@/exchanges/store";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/exchanges/:token/open: the reader has the shared project in front
 * of them. Called by the page after it has been visible for a moment, never on
 * load, so a link scanner fetching the address is not counted as a person.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const limited = await enforce(
    "api.exchange-link-read",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  return jsonResponse({ counted: await openShare((await params).token) });
}
