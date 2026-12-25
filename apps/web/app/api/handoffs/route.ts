import {
  handoffStepsSchema,
  type Answer,
  type handoffsAnswerSchema,
  type handoffStepsAnswerSchema,
} from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { createSteps, readWaiting } from "@/projectRecord/handoffStore";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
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

/**
 * POST /api/handoffs: suggest the next steps from one check-in, across the
 * sender's projects. Steps only: no notes or transcript is taken.
 */
export function POST(request: Request) {
  return recordRoute(request, async (grant) => {
    const body = await readRecordBody(request, handoffStepsSchema);
    return buildJson({
      steps: await createSteps(adminDb, grant, body, new Date()),
    } satisfies Answer<typeof handoffStepsAnswerSchema>);
  });
}
