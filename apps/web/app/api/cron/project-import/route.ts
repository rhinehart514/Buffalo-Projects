import { timingSafeEqual } from "node:crypto";

import { buildJson } from "@/building/http";
import { projectImportEnabledFor } from "@/projectImport/http";
import { buildersWithImportToken, runImport } from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = process.env["CRON_SECRET"];
  if (!secret) {
    return false;
  }
  const given = Buffer.from(request.headers.get("Authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * GET /api/cron/project-import: the nightly re-check. Re-reads GitHub for
 * every builder who connected an import token, one at a time. Not scheduled
 * in vercel.json yet.
 */
export async function GET(request: Request) {
  if (!authorized(request)) {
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
  return buildJson({ ran: results.length, results });
}
