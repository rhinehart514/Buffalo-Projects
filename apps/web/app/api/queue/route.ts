import type {
  Answer,
  queueAnswerSchema,
  queueCardAnswerSchema,
} from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { getSiteUrl } from "@/lib/siteOrigin";
import { recordRoute } from "@/projectRecord/http";
import { readQueue } from "@/projectRecord/queueRead";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/queue: Needs you, the cards at the top of Projects, in the order
 * the screen shows them. Each says whose move it is ("you" is the person),
 * the fact, how long it has waited, the page a person opens (`link`), what an
 * agent's call acts on (`act`) and the evidence that takes it off the list.
 * With an agent's key: its person's list on the projects the key reaches.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const site = getSiteUrl().replace(/\/+$/u, "");
    const { items } = await readQueue(adminDb, grant, new Date());
    return buildJson({
      items: items.map(
        ({ move, ...item }) =>
          ({
            ...item,
            button: move.label,
            link: `${site}${move.href}`,
          }) satisfies Answer<typeof queueCardAnswerSchema>,
      ),
    } satisfies Answer<typeof queueAnswerSchema>);
  });
}
