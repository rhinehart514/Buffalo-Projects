import { buildJson } from "@/lib/http/response";
import { projectCardsOpen, readPublicCard } from "@/projectRecord/cards";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ cardId: string }>;
}

/**
 * GET /api/cards/:id: a project's opt-in card as data. 404 while
 * PROJECT_CARDS_OPEN is off, and for a card taken down. Never cached, so a
 * card taken down stops answering at once.
 */
export async function GET(_request: Request, context: RouteContext) {
  if (!projectCardsOpen()) {
    return buildJson({ error: "Not found" }, 404);
  }
  const card = await readPublicCard(
    adminDb,
    (await context.params).cardId,
    new Date(),
  );
  const response = card
    ? buildJson({ card })
    : buildJson({ error: "Not found" }, 404);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
