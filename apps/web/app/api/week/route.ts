import type { Answer, weekAnswerSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { isAgentAlertsEnabled } from "@/week/config";
import { weekMutationSchema } from "@/week/contracts";
import { NEWS_TOPICS } from "@/week/news";
import { readNews } from "@/week/newsReader";
import { mutateWeek, readWeek } from "@/week/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/week: the signed-in person's week, or their agent's read of it
 * with a key that may read. Private to that person; never cached. An agent's
 * answer carries a cursor, and `?cursor=` answers only what is new since.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    if (grant.scopes !== "person" && !grant.scopes.includes("read")) {
      return buildJson({ error: "This key may not read" }, 403);
    }
    const now = new Date();
    const cursor = new URL(request.url).searchParams.get("cursor");
    const newsSince = (from: string | null) =>
      readNews(
        adminDb,
        adminAuth,
        grant.principalId,
        { topics: NEWS_TOPICS, cursor: from },
        now,
      );
    if (cursor !== null) {
      return isAgentAlertsEnabled()
        ? buildJson(await newsSince(cursor))
        : buildJson(
            { error: "What is new since a cursor isn't open yet" },
            404,
          );
    }
    // Taken before the week is read: what lands in between is told again, never missed.
    const start =
      isAgentAlertsEnabled() && grant.actor.kind === "agent"
        ? await newsSince(null)
        : null;
    const week = (await readWeek(
      adminDb,
      adminAuth,
      grant.principalId,
      now,
    )) satisfies Answer<typeof weekAnswerSchema>;
    return buildJson(start ? { ...week, cursor: start.cursor } : week);
  });
}

/**
 * PUT /api/week { action }: look, hide or unhide a row, an apply link
 * opened, an answer about it, or forget it. Only the person themselves.
 */
export function PUT(request: Request) {
  return recordRoute(
    request,
    async (grant) => {
      const body = await readRecordBody(request, weekMutationSchema);
      const outcome = await mutateWeek(
        adminDb,
        grant.principalId,
        body,
        new Date(),
      );
      return buildJson(outcome.body, outcome.status);
    },
    { personOnly: true },
  );
}
