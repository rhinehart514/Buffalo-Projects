import { runAllConnections } from "@/connections/read";
import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";
import { projectImportEnabledFor } from "@/projectImport/http";
import {
  buildersWithImportToken,
  buildersWithSites,
  recheckSites,
  runImport,
} from "@/projectImport/store";
import { ensureShownWorkProjects } from "@/projectImport/workProject";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * GET /api/cron/project-import: the nightly re-check. Re-reads GitHub for
 * every builder who connected an import token, one at a time, then reads
 * every address on each builder's table again so "answered" stays true, then
 * reads every connection (Vercel, Stripe) into Results.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  const started = Date.now();
  const results: { uid: string; outcome: string }[] = [];
  for (const uid of await buildersWithImportToken()) {
    if (Date.now() - started > 240_000) {
      results.push({ uid, outcome: "skipped: out of time" });
      continue;
    }
    if (!(await projectImportEnabledFor(uid))) {
      continue;
    }
    try {
      const result = await runImport(uid);
      if (!("error" in result)) {
        await ensureShownWorkProjects(uid);
      }
      results.push({
        uid,
        outcome: "error" in result ? result.error : `${result.count} projects`,
      });
    } catch (error) {
      results.push({
        uid,
        outcome: error instanceof Error ? error.name : "failed",
      });
    }
  }
  // Addresses, after GitHub has had its say about which repos are still there.
  const sites: { uid: string; outcome: string }[] = [];
  for (const uid of await buildersWithSites()) {
    if (Date.now() - started > 240_000) {
      sites.push({ uid, outcome: "skipped: out of time" });
      continue;
    }
    if (!(await projectImportEnabledFor(uid))) {
      continue;
    }
    try {
      const { checked } = await recheckSites(uid);
      if (checked > 0) {
        sites.push({
          uid,
          outcome: `${checked} ${checked === 1 ? "address" : "addresses"}`,
        });
      }
    } catch (error) {
      sites.push({
        uid,
        outcome: error instanceof Error ? error.name : "failed",
      });
    }
  }
  // Connections read in whatever time the GitHub re-check left.
  const connections = await runAllConnections(
    Math.max(285_000 - (Date.now() - started), 0),
  );
  return buildJson({
    ran: results.length,
    results,
    ...(sites.length > 0 ? { sites } : null),
    ...(connections.length > 0 ? { connections } : null),
  });
}
