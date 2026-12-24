import "server-only";

import type { JsonValue } from "@typesafe-ai/sdk";

import {
  applyClarifications,
  buildLocalSearchIntent,
  describeIntent,
  intentFilters,
  normalizePublicSearchIntent,
  rankPublicMapItems,
  removeCriteria,
  type PublicSearchConversationTurn,
  type PublicSearchMode,
  type SearchWorkMode,
} from "./publicSearch";
import { JUDGEABLE_CRITERIA, type JudgeableCriterion } from "./searchChecks";
import type { PublicSearchIntent } from "./searchContract";
import {
  clarification,
  type ClarificationAnswers,
  type ClarificationId,
  type CriterionCheck,
  type PublicSearchRequest,
  type PublicSearchResponse,
  type RemovableCriterion,
  criterionLabel,
  isRemovableCriterion,
} from "./searchContract";
import { matchPublicSearch } from "./searchMatching";
import { SEARCH_RETRIEVAL } from "./searchPolicy";
import {
  checkHits,
  groupSearchResults,
  hitKey,
  type PublicSearchHit,
  type SearchCatalog,
} from "./searchResults";
import type { PublicMapItem, PublicMapLayer } from "./types";

import {
  INTERPRETATION_GATES,
  interpretSearchRequest,
  judgeSearchCandidates,
  decision,
  gatedBoolean,
  type GatedValue,
} from "@/queries/searchJudgment";
import {
  checkRateLimit,
  GLOBAL_RATE_LIMIT_KEY,
} from "@/services/http/rateLimit";
import {
  gate,
  isJevConfigured,
  jevRunner,
  type ConfidenceGate,
  type GateOutcome,
  type JevRunner,
} from "@/services/jev";
export { INTERPRETATION_GATES } from "@/queries/searchJudgment";
import { logger } from "@/utils/logger";

// Code reads the words (terms, roles, places, pay, exclusions, follow-ups).
// One Jev call settles the typed parts, whose options come from the job
// contract's enums. A second Jev call judges the top retrieved results.
// Both calls spend one unit of the visitor's daily AI budget together.

/**
 * Retrieve then judge. Precise matches fill the judged pool first; broad
 * recall (one matching concept is enough) fills the rest, since without a
 * generative model nothing expands the person's words into synonyms.
 * Measured live: 30 judged results took ~380ms and ~4K input tokens, 60 took
 * ~400ms and ~7.8K, so the pool is bounded by how deep a person reads, not by
 * Jev. Final score within the pool is
 * `jevWeight * relevance + (1 - jevWeight) * deterministic`.
 */
export const RERANK = {
  ...SEARCH_RETRIEVAL,
  jevWeight: 0.6,
  /** On relevance 0..1: 0.25 is rubric level 1, 0.5 level 2, 0.75 level 3. */
  relevance: { accept: 0.6, reject: 0.25 },
  /**
   * A broad-recall event must at least partly fit (rubric level 2). A posting
   * must fit better than that: live, "software jobs" scored a contracts
   * administrator 0.54.
   */
  widenedMinimum: { listing: 0.5, posting: 0.6 },
  /** Soft criteria (entry-level, beginner-friendly, topic) judged per result. */
  softCriterion: { accept: 0.7, reject: 0.3 },
} as const satisfies {
  pool: number;
  perOrganization: number;
  jevWeight: number;
  relevance: ConfidenceGate;
  widenedMinimum: Record<"listing" | "posting", number>;
  softCriterion: ConfidenceGate;
};

/** An interactive search cannot wait out the batch client's 10s x 3 attempts. */
const SEARCH_REQUEST_OPTIONS = { timeout: 4_000, retry: { maxRetries: 1 } };

export interface PublicSearchJev {
  /** Null when TYPESAFE_API_KEY is not set. */
  run: JevRunner | null;
  /** Spends one unit of the visitor's daily AI budget; false when exhausted. */
  spendBudget: () => Promise<boolean>;
}

/** Reads and ranks by the local rules alone, spending nothing. */
export const NO_JEV: PublicSearchJev = {
  run: null,
  spendBudget: () => Promise.resolve(false),
};

/** Production Jev access for one visitor's daily budget. */
export function publicSearchJev(usageIdentifier: string): PublicSearchJev {
  return {
    // The client is built on first use, inside the caller's error handling.
    run: isJevConfigured()
      ? (request) => {
          const run = jevRunner(SEARCH_REQUEST_OPTIONS);
          if (!run) {
            throw new Error("TYPESAFE_API_KEY is not set");
          }
          return run(request);
        }
      : null,
    spendBudget: () => spendPublicSearchBudget(usageIdentifier),
  };
}

/**
 * Spends one unit of the visitor's daily budget, then one of the shared
 * daily budget. Either running out sends the search to the local,
 * no-model interpreter.
 */
export async function spendPublicSearchBudget(
  usageIdentifier: string,
  check: typeof checkRateLimit = checkRateLimit,
): Promise<boolean> {
  if (!(await check("api.map-search-ai-day", usageIdentifier)).allowed) {
    return false;
  }
  return (await check("api.map-search-ai-global-day", GLOBAL_RATE_LIMIT_KEY))
    .allowed;
}

const FOLLOW_UP =
  /^(?:and\b|but\b|what about\b|how about\b|only\b|instead\b)|\b(?:ones|those|them|nearby|closer)\b/i;

/** A follow-up with the earlier queries it refines, oldest first; else null. */
export function followUpChain(
  query: string,
  priorTurns: readonly PublicSearchConversationTurn[],
): string[] | null {
  if (!FOLLOW_UP.test(query.trim())) {
    return null;
  }
  const chain: string[] = [];
  for (const turn of [...priorTurns].reverse()) {
    chain.unshift(turn.query.trim());
    if (!FOLLOW_UP.test(turn.query.trim())) {
      break;
    }
  }
  return chain.length ? [...chain, query.trim()] : null;
}

/**
 * Standalone meaning for a follow-up: the chain of earlier queries it refines
 * plus the new words. Built from what the person typed, never from a summary.
 */
export function resolveFollowUp(
  query: string,
  priorTurns: readonly PublicSearchConversationTurn[],
): string | null {
  return followUpChain(query, priorTurns)?.join(" ").slice(0, 240) ?? null;
}

export interface InterpretedPublicSearch {
  intent: PublicSearchIntent;
  mode: PublicSearchMode;
  /**
   * Decisions Jev was unsure about that would change results. Empty in local
   * mode: without Jev there is no calibrated doubt to act on.
   */
  unsure: ClarificationId[];
}

/**
 * Which unsure decisions deserve a question: the kind of result when nothing
 * settled it, a work style the words named but Jev finds a coin flip ("remote"
 * alone), and entry-level when the words did not already ask for it. A work
 * style nobody mentioned is never asked about: live, Jev leans "on site"
 * (0.27 to 0.47) for any job request, the same physical-work habit the job
 * classifier showed, and that is not doubt about what the person wants.
 */
function unsureDecisions(
  intent: PublicSearchIntent,
  layers: readonly GatedValue<PublicMapLayer>[],
  workModes: readonly GatedValue<SearchWorkMode>[],
  entryLevel: GateOutcome,
): ClarificationId[] {
  const unsure = (entry: { outcome: GateOutcome }) =>
    entry.outcome === "unsure";
  const ids: ClarificationId[] = [];
  if (
    !intent.requestedLayers.length &&
    layers.some((entry) => entry.value !== "place" && unsure(entry))
  ) {
    ids.push("resultType");
  }
  if (
    workModes.some(
      (entry) =>
        intent.workModes.includes(entry.value) &&
        gate(entry.probability, INTERPRETATION_GATES.clarifyWorkMode) ===
          "unsure",
    )
  ) {
    ids.push("workMode");
  }
  if (entryLevel === "unsure" && !intent.entryLevel) {
    ids.push("entryLevel");
  }
  return ids;
}

export async function interpretPublicSearchQuery(
  query: string,
  priorTurns: readonly PublicSearchConversationTurn[],
  jev: PublicSearchJev,
): Promise<InterpretedPublicSearch> {
  const recentTurns = priorTurns
    .filter((turn) => turn.query.trim())
    .slice(-3)
    .map((turn) => ({
      query: turn.query.trim().slice(0, 240),
      interpretation: turn.interpretation.trim().slice(0, 180),
    }));
  const resolvedQuery = resolveFollowUp(query, recentTurns);
  const local = resolvedQuery
    ? normalizePublicSearchIntent(query, {
        resolvedQuery,
        summary: `Refining the earlier search: “${resolvedQuery}”`,
      })
    : buildLocalSearchIntent(query);
  const localOnly = { intent: local, mode: "local" as const, unsure: [] };
  if (!jev.run || !local.query) {
    return localOnly;
  }

  try {
    if (!(await jev.spendBudget())) {
      return localOnly;
    }
    const judgment = await interpretSearchRequest(
      { request: query.trim(), earlierTurns: recentTurns },
      jev.run,
    );
    const { layers, workModes, entryLevel } = judgment;
    const intent = normalizePublicSearchIntent(query, {
      resolvedQuery: resolvedQuery ?? undefined,
      goal: judgment.goal,
      requestedLayers: decision(layers),
      sectors: decision(judgment.sectors),
      workModes: decision(workModes),
      employmentTypes: decision(judgment.employmentTypes),
      entryLevel: gatedBoolean(entryLevel),
      beginnerFriendly: judgment.beginnerFriendly,
    });
    return {
      intent,
      mode: "jev",
      unsure: unsureDecisions(intent, layers, workModes, entryLevel),
    };
  } catch (error) {
    logger.warn("Jev search interpretation failed; using the local parser", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
    return localOnly;
  }
}

function clip(value: string | null | undefined, length: number): string | null {
  return value ? value.slice(0, length) : null;
}

/** What Jev reads about one result: published fields only. */
function listing(catalog: SearchCatalog, hit: PublicSearchHit): JsonValue {
  const item = catalog.item(hit.itemId);
  const opening = catalog.opening(hit);
  if (opening && item) {
    return {
      kind: "job posting",
      title: opening.title,
      organization: item.title,
      description: clip(opening.description, 300),
      location: opening.locationLabel,
      workMode: opening.workMode,
      schedule: opening.employmentType,
      sector: opening.sector,
      pay: opening.compensation,
      seniority: opening.attributes.seniority?.value ?? null,
      skills: opening.skills.slice(0, 8),
    };
  }
  return {
    kind: item?.kind ?? "listing",
    title: item?.title ?? "",
    organization: item?.organization ?? "",
    summary: clip(item?.summary, 300),
    location: item?.locationLabel ?? "",
    date: item?.date ?? null,
    facts: item?.facts.slice(0, 6) ?? [],
  };
}

function blendedScore(deterministic: number, relevance: number): number {
  const blended =
    RERANK.jevWeight * relevance +
    (1 - RERANK.jevWeight) * (deterministic / 100);
  return Math.max(1, Math.round(blended * 100));
}

/**
 * The judged pool: precise hits first, then broad recall, at most
 * `RERANK.perOrganization` postings from any one organization.
 */
function judgedPool(
  precise: readonly PublicSearchHit[],
  widened: readonly PublicSearchHit[],
) {
  const preciseKeys = new Set(precise.map(hitKey));
  const perItem = new Map<string, number>();
  const pool: { hit: PublicSearchHit; precise: boolean }[] = [];
  const candidates = [
    ...precise.map((hit) => ({ hit, precise: true })),
    ...widened
      .filter((hit) => !preciseKeys.has(hitKey(hit)))
      .map((hit) => ({ hit, precise: false })),
  ];
  for (const candidate of candidates) {
    if (pool.length >= RERANK.pool) {
      break;
    }
    const taken = perItem.get(candidate.hit.itemId) ?? 0;
    if (candidate.hit.postingId !== null && taken >= RERANK.perOrganization) {
      continue;
    }
    perItem.set(candidate.hit.itemId, taken + 1);
    pool.push(candidate);
  }
  return pool;
}

function softQuestions(
  hit: PublicSearchHit,
  intent: PublicSearchIntent,
): JudgeableCriterion[] {
  const unknown = hit.checks
    .filter(
      (check): check is CriterionCheck & { criterion: JudgeableCriterion } =>
        check.status === "unknown" && check.criterion in JUDGEABLE_CRITERIA,
    )
    .map((check) => check.criterion);
  return intent.roleTerms.length ? [...unknown, "topic"] : unknown;
}

/** Settles an unknown soft check, or adds the topic check, from Jev's answer. */
function judgedChecks(
  checks: readonly CriterionCheck[],
  judged: ReadonlyMap<JudgeableCriterion, number>,
): CriterionCheck[] {
  const settled = (criterion: JudgeableCriterion, probability: number) => {
    const outcome = gate(probability, RERANK.softCriterion);
    return outcome === "unsure"
      ? null
      : {
          criterion,
          label: JUDGEABLE_CRITERIA[criterion].label,
          status: outcome === "accept" ? ("met" as const) : ("unmet" as const),
          basis: "judged" as const,
        };
  };
  const updated = checks.map((check) => {
    const probability = judged.get(check.criterion as JudgeableCriterion);
    return check.status === "unknown" && probability !== undefined
      ? (settled(check.criterion as JudgeableCriterion, probability) ?? check)
      : check;
  });
  const topic = judged.get("topic");
  const topicCheck = topic === undefined ? null : settled("topic", topic);
  return topicCheck ? [...updated, topicCheck] : updated;
}

/**
 * Judges up to `RERANK.pool` postings, events, and places against the
 * interpreted request in one Jev call: a relevance score for each, plus a
 * yes/no for each soft criterion nothing published settles. Precise hits are
 * reordered by the blended score; ones Jev rejects move behind every unjudged
 * hit. A broad-recall hit appears only when Jev judges it at least a partial
 * fit.
 */
export async function rerankPublicSearchHits(
  catalog: SearchCatalog,
  hits: readonly PublicSearchHit[],
  intent: PublicSearchIntent,
  run: JevRunner,
  widened: readonly PublicSearchHit[] = [],
): Promise<PublicSearchHit[]> {
  const pool = judgedPool(hits, widened);
  if (!pool.length) {
    return [...hits];
  }
  const asked = pool.map(({ hit }) => softQuestions(hit, intent));
  const judgments = await judgeSearchCandidates(
    {
      request: intent.semanticQuery,
      interpretation: describeIntent(intent),
      requirements: intent.criteria.map(
        (criterion) =>
          `${criterion.label}: ${criterion.value} (${criterion.strength})`,
      ),
    },
    pool.map(({ hit }, index) => ({
      published: listing(catalog, hit),
      checks: (asked[index] ?? []).map((criterion) => ({
        id: criterion,
        question: JUDGEABLE_CRITERIA[criterion].question,
      })),
    })),
    run,
  );
  const judgedKeys = new Set(pool.map(({ hit }) => hitKey(hit)));
  const judged = pool.map(({ hit, precise }, index) => {
    const judgment = judgments[index];
    if (!judgment) {
      throw new Error("Missing search judgment");
    }
    const soft = new Map(
      Object.entries(judgment.checks) as [JudgeableCriterion, number][],
    );
    const relevance = judgment.relevance;
    return {
      outcome: gate(relevance.score, RERANK.relevance),
      precise,
      index,
      hit: {
        ...hit,
        score: blendedScore(hit.score, relevance.score),
        relevance,
        checks: judgedChecks(hit.checks, soft),
      },
    };
  });
  const ordered = judged
    .filter(({ outcome, precise, hit }) =>
      precise
        ? outcome !== "reject"
        : hit.relevance.score >=
          RERANK.widenedMinimum[hit.postingId === null ? "listing" : "posting"],
    )
    .sort(
      (left, right) =>
        right.hit.score - left.hit.score || left.index - right.index,
    );
  const rejected = judged.filter(
    ({ outcome, precise }) => precise && outcome === "reject",
  );
  return [
    ...ordered.map((entry) => entry.hit),
    ...hits.filter((hit) => !judgedKeys.has(hitKey(hit))),
    ...rejected.map((entry) => entry.hit),
  ];
}

export type PublicMapSearch = Pick<
  PublicSearchRequest,
  "query" | "history" | "layers" | "limit"
> & {
  clarified?: ClarificationAnswers;
  removed?: readonly RemovableCriterion[];
};

/**
 * A question is worth asking only when its answer filters what the person
 * can see: jobs versus events needs both layers on, and work style or
 * entry-level needs jobs to be in play.
 */
function isMaterial(
  id: ClarificationId,
  intent: PublicSearchIntent,
  layers: readonly PublicMapLayer[],
): boolean {
  if (id === "resultType") {
    return layers.includes("job") && layers.includes("event");
  }
  return (
    layers.includes("job") &&
    intent.goal === "find" &&
    (!intent.requestedLayers.length || intent.requestedLayers.includes("job"))
  );
}

/** Enough to count what a removed filter would bring back. */
export const RELAXATION_LIMIT = 100;

/** Filters that would bring results back, with how many each one hides. */
function relaxations(
  items: readonly PublicMapItem[],
  catalog: SearchCatalog,
  intent: PublicSearchIntent,
  layers: readonly PublicMapLayer[],
  now: Date,
): PublicSearchResponse["relaxations"] {
  return intent.criteria.filter(isRemovableCriterion).flatMap((criterion) => {
    const relaxed = removeCriteria(intent, [criterion.id]);
    const count = groupSearchResults(
      catalog,
      checkHits(catalog, rankPublicMapItems(items, relaxed, layers), relaxed),
      RELAXATION_LIMIT,
      now,
    ).length;
    return count
      ? [{ id: criterion.id, label: criterionLabel(criterion), count }]
      : [];
  });
}

/** Interpret, retrieve postings, (when Jev interpreted) judge, and group. */
export async function searchPublicMap(
  search: PublicMapSearch,
  items: readonly PublicMapItem[],
  jev: PublicSearchJev,
  now: Date = new Date(),
): Promise<PublicSearchResponse> {
  const clarified = search.clarified ?? {};
  const interpreted = await interpretPublicSearchQuery(
    search.query,
    search.history,
    jev,
  );
  const intent = removeCriteria(
    applyClarifications(interpreted.intent, clarified),
    search.removed ?? [],
  );
  const { catalog, precise, widened } = matchPublicSearch(
    items,
    intent,
    search.layers,
    interpreted.mode === "jev" && Boolean(jev.run),
  );
  let hits = precise;
  // With every filter removed there is no request left to judge against.
  if (interpreted.mode === "jev" && jev.run && intent.semanticQuery) {
    try {
      hits = await rerankPublicSearchHits(
        catalog,
        hits,
        intent,
        jev.run,
        widened,
      );
    } catch (error) {
      logger.warn("Jev rerank failed; keeping the deterministic order", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
  const question = interpreted.unsure.find(
    (id) =>
      clarified[id] === undefined && isMaterial(id, intent, search.layers),
  );
  const results = groupSearchResults(catalog, hits, search.limit, now);
  return {
    query: intent.query,
    goal: intent.goal,
    layers: search.layers,
    mode: interpreted.mode,
    interpretation: describeIntent(intent),
    criteria: intent.criteria,
    filters: intentFilters(intent),
    clarification: question ? clarification(question) : null,
    results,
    relaxations: results.length
      ? []
      : relaxations(items, catalog, intent, search.layers, now),
  };
}
