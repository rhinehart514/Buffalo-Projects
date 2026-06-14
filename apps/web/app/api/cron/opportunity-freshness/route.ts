import { NextResponse } from "next/server";

import { OPPORTUNITIES } from "@/data/buffalo-opportunities";
import { isAuthorizedCron } from "@/lib/cronAuth";
import { effectiveStatus, isDeadlinePast } from "@/lib/opportunityFreshness";
import {
  readCachedGrantsGov,
  writeCachedGrantsGov,
} from "@/services/opportunitySupplyService";

/**
 * POST /api/cron/opportunity-freshness — daily.
 *
 * Pure date math over the `deadline` field of every opportunity. It flips any
 * listing whose ISO deadline has passed and whose status still reads as open
 * into a closed/over status. NO LLM, no fabrication.
 *
 * The GENERATED corpus (`buffalo-opportunities.ts`) is never rewritten — it is
 * auto-generated from CSV and would be clobbered on regen. Instead:
 *   - The served read path already derives the effective status at read time
 *     (`effectiveStatus` in `targets.ts`), so a past-deadline curated listing
 *     can never read as open even between cron runs. This cron only REPORTS the
 *     curated flips for observability.
 *   - The cached Grants.gov tail (Firestore) IS persisted here: any cached
 *     listing whose closeDate has passed is rewritten to its over status, so
 *     the cache self-heals without waiting for the next ingest.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();

  // 1) Curated corpus: report (don't rewrite — generated file is source of truth
  // and the read path already applies effectiveStatus live).
  const curatedFlipped = OPPORTUNITIES.filter(
    (o) => isDeadlinePast(o, now) && effectiveStatus(o, now) !== o.status,
  ).map((o) => o.id);

  // 2) Cached Grants.gov tail: persist any deadline-passed flips into the cache.
  const cached = await readCachedGrantsGov();
  const reconciled = cached.map((o) => {
    const status = effectiveStatus(o, now);
    return status === o.status ? o : { ...o, status };
  });
  const cachedFlipped = reconciled.filter(
    (o, i) => o.status !== cached[i]?.status,
  );

  if (cachedFlipped.length > 0) {
    await writeCachedGrantsGov(reconciled);
  }

  return NextResponse.json({
    ok: true,
    now: now.toISOString().slice(0, 10),
    curatedScanned: OPPORTUNITIES.length,
    curatedFlipped,
    cachedScanned: cached.length,
    cachedFlipped: cachedFlipped.map((o) => o.id),
  });
}

export const GET = POST;
