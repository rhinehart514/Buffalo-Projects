import { sayWouldUse } from "@/exchanges/store";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/exchanges/:token/would-use: the reader says they would use it. */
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
  return (await sayWouldUse((await params).token))
    ? jsonResponse({ said: true })
    : jsonResponse(
        { error: "This link has expired or was never issued." },
        { status: 404 },
      );
}
