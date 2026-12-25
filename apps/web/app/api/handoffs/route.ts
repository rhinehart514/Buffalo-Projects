import type { Answer, handoffsAnswerSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readWaiting } from "@/projectRecord/handoffStore";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const sinceSchema = z.string().datetime().nullable();

/**
 * GET /api/handoffs?since=<cursor>: whose move each open handoff is, with a
 * next line and link each, counts per project, what the caller asked, what
 * waits on an agent's person, and with since, everything that changed.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const since = sinceSchema.parse(
      new URL(request.url).searchParams.get("since"),
    );
    return buildJson(
      (await readWaiting(adminDb, grant, { since })) satisfies Answer<
        typeof handoffsAnswerSchema
      >,
    );
  });
}
