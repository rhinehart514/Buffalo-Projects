import { recordIdSchema } from "@buffalo/schema";

import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { buildJson } from "@/lib/http/response";
import { readPublicProof } from "@/projectRecord/proofStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * GET /api/projects/:id/proof: a public Project's evidence, as a statement any
 * agent can check without an account. Nothing for a private or link-only
 * project, or while public pages are closed: the same answer as a missing one.
 */
export async function GET(request: Request, context: RouteContext) {
  const limit = await enforceApiRateLimit(request);
  if (!limit.allowed) {
    return limit.response ?? buildJson({ error: "Rate limit exceeded" }, 429);
  }
  const parsed = recordIdSchema.safeParse((await context.params).projectId);
  const proof = parsed.success
    ? await readPublicProof(adminDb, parsed.data, new Date())
    : null;
  if (!proof) {
    return buildJson({ error: "No public proof for this project" }, 404);
  }
  const response = buildJson(proof);
  response.headers.set("cache-control", "public, max-age=60");
  return response;
}
