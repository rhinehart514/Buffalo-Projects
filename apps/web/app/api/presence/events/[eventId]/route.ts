import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { eventPresence } from "@/presence/store";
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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || eventId.length > 200) {
    return NextResponse.json(
      { error: "Add ?date=YYYY-MM-DD for the night you mean." },
      { status: 400, headers: OPEN },
    );
  }
  try {
    return NextResponse.json(await eventPresence(eventId, date), {
      headers: OPEN,
    });
  } catch (error) {
    logger.error("event presence read failed", error);
    return NextResponse.json(
      { error: "Couldn't read who's going." },
      { status: 500, headers: OPEN },
    );
  }
}
