import { applyRecipeInputSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { applyRecipe, readRecipeOffers } from "@/projectRecord/recipeStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/projects/recipes?projectId=: fixes that worked elsewhere and fit
 * open work here, for one project or every one you can reach.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const raw = new URL(request.url).searchParams.get("projectId");
    const projectId = raw === null ? null : recordIdSchema.parse(raw);
    return buildJson({
      offers: await readRecipeOffers(adminDb, grant, projectId),
    });
  });
}

/** POST /api/projects/recipes { recipeId, projectId, loopId, to? }: apply one. */
export function POST(request: Request) {
  return recordRoute(request, async (grant) => {
    const input = await readRecordBody(request, applyRecipeInputSchema);
    return buildJson(await applyRecipe(adminDb, grant, input, new Date()));
  });
}
