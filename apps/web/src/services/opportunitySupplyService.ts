// Server-side opportunity supply: composes the hand-seeded curated corpus with
// the cached Grants.gov tail (national/federal) into one OpportunitySource the
// matcher reads. The generated `buffalo-opportunities.ts` stays the source of
// truth for the local core; the federal tail lives in Firestore (refreshed by
// the grants-gov-ingest cron) so it self-maintains without rewriting the
// generated file.
//
// Resilient by contract: a missing/empty cache or a Firestore read failure
// degrades to the curated corpus alone — never a throw.

import {
  CuratedOpportunitySource,
  type Opportunity,
  type OpportunitySource,
} from "@/data/buffalo-opportunities";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/** Firestore home for cached ingested supply. One doc per source. */
const CACHE_COLLECTION = "opportunityCache";
const GRANTS_GOV_DOC = "grants-gov";
/** Human-confirmed status overrides applied on top of the curated core (one
 *  doc, keyed by opportunity id → patch). Written ONLY on a human confirm. */
const CONFIRMED_OVERRIDES_DOC = "confirmed-overrides";
/** Human-confirmed NEW national-tail listings from agent discovery (gated). */
const CONFIRMED_TAIL_DOC = "confirmed-tail";

interface CacheDoc {
  opportunities?: Opportunity[];
  updatedAt?: unknown;
}

/** A field patch applied to an existing curated listing on human confirm. */
export type OpportunityOverride = Partial<Opportunity>;

interface OverridesDoc {
  /** opportunityId → field patch (e.g. { status, lastVerified }). */
  overrides?: Record<string, OpportunityOverride>;
  updatedAt?: unknown;
}

/** Read the cached Grants.gov opportunities. Empty array on any failure. */
export async function readCachedGrantsGov(): Promise<Opportunity[]> {
  try {
    const snap = await adminDb
      .collection(CACHE_COLLECTION)
      .doc(GRANTS_GOV_DOC)
      .get();
    if (!snap.exists) {
      return [];
    }
    const data = snap.data() as CacheDoc | undefined;
    const opps = data?.opportunities;
    return Array.isArray(opps) ? opps : [];
  } catch (err) {
    logger.warn("readCachedGrantsGov failed", err);
    return [];
  }
}

/** Persist the freshly-ingested Grants.gov opportunities to the cache. */
export async function writeCachedGrantsGov(
  opportunities: Opportunity[],
): Promise<void> {
  await adminDb
    .collection(CACHE_COLLECTION)
    .doc(GRANTS_GOV_DOC)
    .set({ opportunities, updatedAt: new Date() });
}

/**
 * Merge two opportunity lists, deduping by `id` — the curated corpus wins on a
 * collision (the hand-verified local entry is always authoritative over an
 * ingested one).
 */
function mergeById(
  curated: Opportunity[],
  ingested: Opportunity[],
): Opportunity[] {
  const seen = new Set(curated.map((o) => o.id));
  const extra = ingested.filter((o) => !seen.has(o.id));
  return [...curated, ...extra];
}

// ── Human-confirmed changes (applied ONLY after an admin one-click) ─────────

/** Read the human-confirmed overrides map (opportunityId → patch). {} on any
 *  failure. */
export async function readConfirmedOverrides(): Promise<
  Record<string, OpportunityOverride>
> {
  try {
    const snap = await adminDb
      .collection(CACHE_COLLECTION)
      .doc(CONFIRMED_OVERRIDES_DOC)
      .get();
    if (!snap.exists) {
      return {};
    }
    const data = snap.data() as OverridesDoc | undefined;
    return data?.overrides ?? {};
  } catch (err) {
    logger.warn("readConfirmedOverrides failed", err);
    return {};
  }
}

/** Read the human-confirmed new national-tail listings. [] on any failure. */
export async function readConfirmedTail(): Promise<Opportunity[]> {
  try {
    const snap = await adminDb
      .collection(CACHE_COLLECTION)
      .doc(CONFIRMED_TAIL_DOC)
      .get();
    if (!snap.exists) {
      return [];
    }
    const data = snap.data() as CacheDoc | undefined;
    const opps = data?.opportunities;
    return Array.isArray(opps) ? opps : [];
  } catch (err) {
    logger.warn("readConfirmedTail failed", err);
    return [];
  }
}

/**
 * Apply a human-confirmed field patch to an EXISTING listing. Merges the patch
 * into the overrides map keyed by opportunity id. Called ONLY from the admin
 * confirm path — never from a cron, never from an LLM. The curated source file
 * is never rewritten; the override layer carries the confirmed change.
 */
export async function applyConfirmedOverride(
  opportunityId: string,
  patch: OpportunityOverride,
): Promise<void> {
  const existing = await readConfirmedOverrides();
  const next = {
    ...existing,
    [opportunityId]: { ...existing[opportunityId], ...patch },
  };
  await adminDb
    .collection(CACHE_COLLECTION)
    .doc(CONFIRMED_OVERRIDES_DOC)
    .set({ overrides: next, updatedAt: new Date() });
}

/**
 * Append a human-confirmed NEW national-tail listing. Idempotent on `id`. Called
 * ONLY from the admin confirm path for a gated agent-discovery proposal. The
 * hyper-local core is never grown this way — only the national tail.
 */
export async function appendConfirmedTail(
  opportunity: Opportunity,
): Promise<void> {
  const existing = await readConfirmedTail();
  const deduped = existing.filter((o) => o.id !== opportunity.id);
  deduped.push(opportunity);
  await adminDb
    .collection(CACHE_COLLECTION)
    .doc(CONFIRMED_TAIL_DOC)
    .set({ opportunities: deduped, updatedAt: new Date() });
}

/** Apply the confirmed overrides map onto a list of opportunities. */
function applyOverrides(
  opps: Opportunity[],
  overrides: Record<string, OpportunityOverride>,
): Opportunity[] {
  return opps.map((o) => {
    const patch = overrides[o.id];
    return patch ? { ...o, ...patch } : o;
  });
}

/**
 * The composed live supply: curated corpus + cached Grants.gov tail. This is
 * what server routes should hand to `matchTargetsFromSource` / `allTargetsFromSource`
 * so the federal tail flows into routing alongside the local core.
 */
export const composedOpportunitySource: OpportunitySource = {
  id: "composed-curated+grants-gov+confirmed",
  async getOpportunities() {
    const [curated, grantsGov, overrides, confirmedTail] = await Promise.all([
      CuratedOpportunitySource.getOpportunities(),
      readCachedGrantsGov(),
      readConfirmedOverrides(),
      readConfirmedTail(),
    ]);
    // Human-confirmed status/field changes ride on top of the curated core
    // (and the federal tail) as an override layer — the generated source file
    // is never rewritten. Human-confirmed national-tail listings are merged in
    // like any ingested tail (curated still wins on an id collision).
    const withFederal = mergeById(curated, grantsGov);
    const withConfirmedTail = mergeById(withFederal, confirmedTail);
    return applyOverrides(withConfirmedTail, overrides);
  },
};
