import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";
import { refreshKeySources } from "@/projectRecord/connectors/connect";
import { githubServerAuthorization } from "@/projectRecord/read/github";
import { refreshAllPublicSources } from "@/projectRecord/read/refresh";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 240;

/**
 * Projects read a night. Unauthenticated GitHub allows 60 calls an hour and a
 * repository takes about eight, so without server credentials a night reads a
 * handful; the next night carries on where this one stopped.
 */
function budget(): number {
  return githubServerAuthorization() ? 300 : 6;
}

/** Sources read with a key go first and get this long; GitHub and sites the rest. */
const KEYED_BUDGET_MS = 30_000;

/**
 * GET /api/cron/record-read: read every project's sources again (keyed
 * sources such as Stripe and Plausible, then repositories and sites) and
 * write only what's new. Private projects too: it is their owner's data.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  const now = new Date();
  const keyed = await refreshKeySources(adminDb, now, {
    budgetMs: KEYED_BUDGET_MS,
  });
  return buildJson({
    ...(await refreshAllPublicSources(adminDb, now, budget())),
    keyedSources: keyed.sources,
  });
}
