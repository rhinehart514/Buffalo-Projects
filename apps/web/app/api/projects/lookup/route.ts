import { sourceKindSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { assertReads } from "@/projectRecord/core";
import { recordRoute } from "@/projectRecord/http";
import { findProjectBySource } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const lookupSchema = z.object({
  kind: sourceKindSchema,
  ref: z.string().trim().min(1).max(500),
});

/** GET /api/projects/lookup?kind=repo&ref=owner/name: the project a source belongs to. */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    assertReads(grant);
    const url = new URL(request.url);
    const input = lookupSchema.parse({
      kind: url.searchParams.get("kind"),
      ref: url.searchParams.get("ref"),
    });
    return buildJson({
      match: await findProjectBySource(adminDb, grant, input.kind, input.ref),
    });
  });
}
