import type { Answer, weekAnswerSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { weekMutationSchema } from "@/week/contracts";
import { mutateWeek, readWants, readWeek } from "@/week/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/week: the signed-in person's week, or their agent's read of it
 * with a key that may read. Private to that person; never cached.
 * `?only=wants` answers just what they want from Buffalo, for Projects.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    if (grant.scopes !== "person" && !grant.scopes.includes("read")) {
      return buildJson({ error: "This key may not read" }, 403);
    }
    if (new URL(request.url).searchParams.get("only") === "wants") {
      return buildJson({ wants: await readWants(adminDb, grant.principalId) });
    }
    return buildJson(
      (await readWeek(
        adminDb,
        adminAuth,
        grant.principalId,
        new Date(),
      )) satisfies Answer<typeof weekAnswerSchema>,
    );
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
