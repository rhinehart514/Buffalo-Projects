import { nightsFor } from "@/composition/projectNights";
import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { logger } from "@/utils/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(
  body: { error: string } | Awaited<ReturnType<typeof nightsFor>>,
  status: number,
): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/**
 * GET /api/events/spots: for the person signed in, the native nights coming
 * up that a project can take a spot on, and the spots their projects hold.
 * Private: a spot's Project is never on the public lineup.
 */
export async function GET(request: Request) {
  const uid = (await verifyNetworkSubject(request))?.uid ?? null;
  if (!uid) {
    return reply({ error: "Sign in to see your spots." }, 401);
  }
  try {
    return reply(await nightsFor(uid), 200);
  } catch (error) {
    logger.error("[events/spots] read failed", error);
    return reply({ error: "Nights didn't load. Try again." }, 503);
  }
}
