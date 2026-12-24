import { jsonResponse } from "@/lib/http/response";
import { presenceInputSchema } from "@/presence/model";
import { eventPresence } from "@/presence/store";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";
import { logger } from "@/utils/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const OPEN = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

/**
 * GET /api/presence/events/{eventId}?date=YYYY-MM-DD: how many people are
 * going to one night, and the names and projects of those who chose to be
 * shown. Open to any site, bot or agent; no key needed.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ eventId: string }> },
) {
  const limited = await enforce("api.read", ipIdentifier(request));
  if (limited) {
    return limited;
  }
  const { eventId } = await params;
  const date = new URL(request.url).searchParams.get("date") ?? "";
  if (
    !presenceInputSchema.shape.date.safeParse(date).success ||
    eventId.length > 200
  ) {
    return jsonResponse(
      { error: "Add ?date=YYYY-MM-DD for the night you mean." },
      { status: 400, headers: OPEN },
    );
  }
  try {
    return jsonResponse(await eventPresence(eventId, date), {
      headers: OPEN,
    });
  } catch (error) {
    logger.error("event presence read failed", error);
    return jsonResponse(
      { error: "Couldn't read who's going." },
      { status: 500, headers: OPEN },
    );
  }
}
