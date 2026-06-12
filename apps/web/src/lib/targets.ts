// The shared matching spine for the routing record: it normalizes the two
// hand-seeded Buffalo supply corpora — opportunities (grants, programs,
// fellowships, accelerators, competitions) and events (rooms) — into one
// `Target` shape, then deterministically matches and ranks them against a
// builder's record (or against an event's own audience).
//
// Hard rules encoded here:
//   - We NEVER score the QUALITY of a builder's work. The only "gap" we ever
//     surface is the distance to the TARGET's OWN stated eligibility/stage/tags
//     — quoted from the corpus, never our judgment.
//   - A target whose status reads as over ('deadline-passed*' / 'closed*') is
//     marked temporal:'past' and hard-down-ranked; it never reads as open.
//   - `when` is the VERBATIM cadence/deadline text from the corpus, never
//     reformatted.
//
// Timing rule: this module NEVER reads the wall clock at load. Every temporal
// comparison takes a `now: Date` the CALLER supplies (the API route / server
// component constructs it at request time). Defaults are applied only INSIDE
// functions, never at top-level module scope.

import { ROOMS, type EcosystemGroupId, type Room } from "@/data/buffalo-events";
import {
  OPPORTUNITIES,
  defaultOpportunitySource,
  type Opportunity,
  type OpportunitySource,
} from "@/data/buffalo-opportunities";
import type { Builder, Project } from "@/types/domain";

// ── Unified target shape ──────────────────────────────────────────────────

export type TargetKind = "event" | "opportunity";

export type TargetGeography = "wny-local" | "ny-state" | "national" | "unknown";

export type TargetStage = "student" | "early-founder" | "any";

export type TargetTemporal = "upcoming" | "past" | "rolling" | "unknown";

/**
 * One normalized supply item — an event room or an opportunity — flattened so
 * the matcher and the UI can treat both the same way.
 */
export interface Target {
  id: string;
  kind: TargetKind;
  name: string;
  host: string;
  /** One line. Opportunities use `description`; events derive from type/audience. */
  blurb: string;
  tags: string[];
  stage: TargetStage;
  geography: TargetGeography;
  /** VERBATIM `dateOrCadence` / `deadlineOrCadence` — never reformatted. */
  when: string;
  /** Raw verification/status text from the corpus, surfaced truthfully. */
  status: string;
  sourceUrl: string;
  temporal: TargetTemporal;
  /** Priority string ('P0'..'P3') carried through for ranking + display. */
  priority: string;
  /**
   * Raw kind text from the corpus (opportunity `type` or event `type`), kept so
   * the inbox can present a coarse 'event'|'grant'|'program'|'hackathon'|'role'
   * label without re-reading the source corpora.
   */
  rawType: string;
  /** Physical/venue location when the corpus states one (events). */
  location?: string;
}

// ── Event → tag mapping ────────────────────────────────────────────────────

/**
 * Explicit tag list per ecosystem group. Events carry no skill tags of their
 * own, so the group is the only structured signal we can match on. Kept
 * deliberately broad — these are matching hints, not claims about any one room.
 */
export const ECOSYSTEM_GROUP_TAGS: Record<EcosystemGroupId, string[]> = {
  "project-producing": ["software", "hardware", "technical", "student"],
  "student-founder-pipeline": ["student", "founder"],
  "founder-build-room": ["founder", "early-founder"],
  "capital-investor-room": ["founder", "early-founder", "capital"],
  "incubator-support-infrastructure": ["founder", "early-founder", "any"],
  "talent-hiring-surface": ["student", "technical", "any"],
  "technical-community-room": ["software", "technical", "community"],
  "recognition-story-surface": ["founder", "any", "community"],
  "main-street-business-builder": ["operator", "civic", "small-business"],
};

/**
 * A status string reads as over when it begins with one of these prefixes. Such
 * targets are forced to temporal:'past' and hard-down-ranked so they can never
 * surface as actionable/open.
 */
const OVER_STATUS_PREFIXES = ["deadline-passed", "closed"] as const;

function statusIsOver(status: string): boolean {
  const s = status.trim().toLowerCase();
  return OVER_STATUS_PREFIXES.some((prefix) => s.startsWith(prefix));
}

/**
 * A status reads as unverified when it can't be trusted to be confirmed-open
 * (e.g. 'unverified', 'unverified-2026', 'unverified-next-cohort'). Such a
 * listing must never enter the live/actionable lane as if it were open.
 */
function statusIsUnverified(status: string): boolean {
  return status.trim().toLowerCase().startsWith("unverified");
}

// ── Normalizers ────────────────────────────────────────────────────────────

/**
 * Opportunity → Target. Temporal is derived from the corpus' own truth signals:
 * an over-status forces 'past'; an explicit ISO `deadline` in the past (vs the
 * caller's `now`) is 'past'; `isRolling` is 'rolling'; a dated future or
 * confirmed-open undated listing is 'upcoming'; an undated unverified listing
 * is 'unknown' so it never reads as confirmed-open in the live lane.
 */
export function toTargetFromOpportunity(
  opp: Opportunity,
  now: Date = new Date(),
): Target {
  let temporal: TargetTemporal;
  if (statusIsOver(opp.status)) {
    temporal = "past";
  } else if (opp.deadline) {
    const deadlineDate = new Date(opp.deadline);
    temporal = Number.isNaN(deadlineDate.getTime())
      ? opp.isRolling
        ? "rolling"
        : "unknown"
      : deadlineDate.getTime() < now.getTime()
        ? "past"
        : "upcoming";
  } else if (opp.isRolling) {
    temporal = "rolling";
  } else if (statusIsUnverified(opp.status)) {
    // Non-rolling, no resolved date, AND an unverified status: we can't claim
    // this is confirmed-open, so it stays out of the live/actionable lane.
    temporal = "unknown";
  } else {
    // Non-rolling with no resolved date but a confirmed-open status
    // (e.g. 'open-2026', 'final-cycle-2026', 'next-deadline-*') — still open.
    temporal = "upcoming";
  }

  return {
    id: opp.id,
    kind: "opportunity",
    name: opp.name,
    host: opp.host,
    blurb: opp.description,
    tags: opp.skillTags,
    stage: opp.stage,
    geography: opp.geography,
    when: opp.deadlineOrCadence,
    status: opp.status,
    sourceUrl: opp.sourceUrl,
    temporal,
    priority: opp.priority,
    rawType: opp.type,
  };
}

/** Derive a coarse stage from a room's mapped tag set. */
function stageFromTags(tags: string[]): TargetStage {
  const has = (t: string) => tags.includes(t);
  if (has("student") && !has("founder") && !has("early-founder")) {
    return "student";
  }
  if (has("early-founder") || has("founder")) {
    return "early-founder";
  }
  if (has("student")) {
    // Mixed student+founder rooms fit either side.
    return "any";
  }
  return "any";
}

/**
 * Room (event) → Target. Events have no geography field — the whole corpus is
 * Buffalo, so we set 'wny-local'. Tags come from the ecosystem-group record;
 * stage is derived from those tags. Temporal is from `startDate` vs the
 * caller-supplied `now`, falling back to 'rolling' for recurring rooms and
 * 'unknown' when there is neither a date nor recurrence.
 */
export function toTargetFromRoom(room: Room, now: Date = new Date()): Target {
  const tags = ECOSYSTEM_GROUP_TAGS[room.ecosystemGroup] ?? [];
  const stage = stageFromTags(tags);

  let temporal: TargetTemporal;
  if (statusIsOver(room.status)) {
    temporal = "past";
  } else if (room.startDate) {
    const start = new Date(room.startDate);
    temporal = Number.isNaN(start.getTime())
      ? room.isRecurring
        ? "rolling"
        : "unknown"
      : start.getTime() < now.getTime()
        ? room.isRecurring
          ? "rolling"
          : "past"
        : "upcoming";
  } else if (room.isRecurring) {
    temporal = "rolling";
  } else {
    temporal = "unknown";
  }

  // Event blurb: derive from type + audience (one line), no corpus description.
  const blurb = room.audience ? `${room.type} for ${room.audience}` : room.type;

  return {
    id: room.id,
    kind: "event",
    name: room.name,
    host: room.host,
    blurb,
    tags,
    stage,
    geography: "wny-local",
    when: room.dateOrCadence,
    status: room.status,
    sourceUrl: room.sourceUrl,
    temporal,
    priority: room.priority,
    rawType: room.type,
    ...(room.venue ? { location: room.venue } : {}),
  };
}

/**
 * The full normalized supply: every opportunity plus every event room.
 * Caller supplies `now` so temporal buckets are computed at request time.
 */
export function allTargets(now: Date = new Date()): Target[] {
  return [
    ...OPPORTUNITIES.map((o) => toTargetFromOpportunity(o, now)),
    ...ROOMS.map((r) => toTargetFromRoom(r, now)),
  ];
}

/**
 * Source-aware supply: pull opportunities from a pluggable `OpportunitySource`
 * (curated today, live ingestion later) instead of the hard-wired corpus, then
 * fold in the event rooms. Resilient by contract — if the source throws or is
 * unwired, opportunities degrade to [] and the event rooms still flow through,
 * so a sparse/unavailable supply never breaks the routing surface.
 */
export async function allTargetsFromSource(
  source: OpportunitySource = defaultOpportunitySource,
  now: Date = new Date(),
): Promise<Target[]> {
  const opportunities = await source.getOpportunities().catch(() => []);
  return [
    ...opportunities.map((o) => toTargetFromOpportunity(o, now)),
    ...ROOMS.map((r) => toTargetFromRoom(r, now)),
  ];
}

// ── Matcher ────────────────────────────────────────────────────────────────

/** What the builder (or event) brings to the match. */
export interface MatchContext {
  tags?: string[];
  stage?: string;
  geography?: string;
}

export interface TargetMatch {
  target: Target;
  score: number;
  /** Human one-liners explaining the match. */
  reasons: string[];
  /**
   * The concrete tags that overlap between the target and the context — the
   * un-vague evidence of WHY this matched. Empty when there's no tag overlap.
   * The UI can render these as chips instead of a generic sentence.
   */
  matchedTags: string[];
  /** Does the builder context clear the target's OWN stated bar? */
  qualifies: boolean;
  /**
   * What the TARGET asks for that the context lacks — never a judgment of the
   * builder's work quality. Null when `qualifies`.
   */
  gap: string | null;
}

export interface MatchOptions {
  /** Cap the number of returned matches (highest score first). */
  limit?: number;
}

const PRIORITY_SCORE: Record<string, number> = {
  P0: 4,
  P1: 3,
  P2: 2,
  P3: 1,
};

const TAG_OVERLAP_WEIGHT = 3;
const STAGE_FIT_BONUS = 4;
const LOCAL_BOOST = 3;
const OVER_PENALTY = 1000;

function normalizeTags(tags: readonly string[] | undefined): string[] {
  return Array.from(
    new Set(
      (tags ?? [])
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0),
    ),
  );
}

/**
 * Compute qualification + gap from the TARGET's own stated stage/tags vs the
 * context. The gap always describes what the target requires; it is never a
 * verdict on the quality of anything the builder built.
 */
function deriveQualification(
  target: Target,
  ctxStage: string | undefined,
  ctxTags: string[],
): { qualifies: boolean; gap: string | null } {
  // An over target is never "qualifies open".
  if (target.temporal === "past") {
    return { qualifies: false, gap: "this round is over" };
  }

  // Stage gate: 'any' targets accept anyone. Otherwise the context stage must
  // match the target's stated stage.
  if (target.stage !== "any" && ctxStage && ctxStage !== target.stage) {
    const want =
      target.stage === "student" ? "students" : "early-stage founders";
    return {
      qualifies: false,
      gap: `asks for ${want}`,
    };
  }

  // Tag gate: a target with specific (non-'any') skill tags wants at least one
  // overlap with the context's tags. We quote the target's tags, never grade.
  const targetSpecificTags = target.tags.filter((t) => t !== "any");
  if (targetSpecificTags.length > 0 && ctxTags.length > 0) {
    const overlap = targetSpecificTags.some((t) =>
      ctxTags.includes(t.toLowerCase()),
    );
    if (!overlap) {
      const list = targetSpecificTags.slice(0, 3).join(", ");
      return { qualifies: false, gap: `looks for ${list} work` };
    }
  }

  return { qualifies: true, gap: null };
}

function scoreTarget(
  target: Target,
  ctxTags: string[],
  ctxStage: string | undefined,
  ctxGeography: string | undefined,
): { score: number; reasons: string[]; matchedTags: string[] } {
  const reasons: string[] = [];
  let score = 0;

  // Tag overlap.
  const targetTags = normalizeTags(target.tags);
  const overlap = targetTags.filter((t) => t !== "any" && ctxTags.includes(t));
  if (overlap.length > 0) {
    score += overlap.length * TAG_OVERLAP_WEIGHT;
    reasons.push(`matches your ${overlap.slice(0, 2).join(" + ")} work`);
  }

  // Stage fit.
  if (ctxStage && (target.stage === ctxStage || target.stage === "any")) {
    score += STAGE_FIT_BONUS;
    if (target.stage === ctxStage) {
      reasons.push(
        ctxStage === "student"
          ? "open to students"
          : "fits early-stage founders",
      );
    }
  }

  // Geography local-boost — only when the context is itself Buffalo-local.
  if (ctxGeography === "wny-local" && target.geography === "wny-local") {
    score += LOCAL_BOOST;
    reasons.push("local to Buffalo");
  }

  // Priority weight.
  score += PRIORITY_SCORE[target.priority] ?? 0;

  // Temporal signal.
  if (target.temporal === "rolling") {
    reasons.push("open now");
  } else if (target.temporal === "upcoming") {
    reasons.push("coming up");
  }

  // Over targets are hard-down-ranked so they sink below everything live.
  if (target.temporal === "past") {
    score -= OVER_PENALTY;
    reasons.push("this round is over");
  }

  return { score, reasons, matchedTags: overlap };
}

/**
 * Deterministic, explainable match. No AI, no network. Ranks every target by
 * tag overlap + stage fit + local boost + priority; targets whose status reads
 * as over are forced past and sink below the live set. `qualifies`/`gap` come
 * only from the target's own stated bar.
 */
export function matchTargets(
  ctx: MatchContext,
  opts: MatchOptions & { now?: Date } = {},
): TargetMatch[] {
  const now = opts.now ?? new Date();
  const ctxTags = normalizeTags(ctx.tags);
  const ctxStage = ctx.stage?.trim() || undefined;
  const ctxGeography = ctx.geography?.trim() || undefined;

  const matches: TargetMatch[] = allTargets(now).map((target) => {
    const { score, reasons, matchedTags } = scoreTarget(
      target,
      ctxTags,
      ctxStage,
      ctxGeography,
    );
    const { qualifies, gap } = deriveQualification(target, ctxStage, ctxTags);
    return { target, score, reasons, matchedTags, qualifies, gap };
  });

  matches.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    // Stable-ish tiebreak: live before past, then by name.
    if (a.target.temporal === "past" && b.target.temporal !== "past") {
      return 1;
    }
    if (b.target.temporal === "past" && a.target.temporal !== "past") {
      return -1;
    }
    return a.target.name.localeCompare(b.target.name);
  });

  if (typeof opts.limit === "number" && opts.limit >= 0) {
    return matches.slice(0, opts.limit);
  }
  return matches;
}

// ── Inbox match shape ──────────────────────────────────────────────────────
//
// The hub "routing inbox" renders a "why you qualify" card per match. It does
// not want the internal scoring/Target machinery — it wants a compact,
// honest, presentation-ready record. `Match` is that record. Build it from a
// `TargetMatch` via `toMatch`.

/** Coarse, inbox-facing kind. Wider corpus types collapse into this set. */
export type MatchOpportunityType =
  | "event"
  | "grant"
  | "program"
  | "hackathon"
  | "role";

export interface MatchOpportunity {
  id: string;
  title: string;
  org: string;
  type: MatchOpportunityType;
  /** Verbatim deadline/cadence text, or null when none is stated. */
  deadline?: string | null;
  url: string;
  location?: string;
}

export interface MatchFit {
  /**
   * Plain-language "why you" lines — concrete and HONEST. When fit is partial,
   * the caveat (what the target asks for that the builder lacks) is included
   * here too, never hidden, so the card reads true rather than salesy.
   */
  reasons: string[];
  /** Stated eligibility criteria the builder meets. */
  met: string[];
  /** Stated eligibility criteria the builder does NOT meet. */
  unmet: string[];
}

export interface Match {
  opportunity: MatchOpportunity;
  fit: MatchFit;
}

/**
 * Collapse a raw corpus kind into the inbox's coarse type set. Hackathons keep
 * their identity; every other event is 'event'; talent/job rooms and roles map
 * to 'role'; grants stay 'grant'; everything else opportunity-side that confers
 * money/space/mentorship reads as a 'program'.
 */
function coarseType(target: Target): MatchOpportunityType {
  const raw = target.rawType.trim().toLowerCase();
  if (raw.includes("hackathon")) {
    return "hackathon";
  }
  if (target.kind === "event") {
    if (raw.includes("career") || raw.includes("hiring")) {
      return "role";
    }
    return "event";
  }
  if (raw.includes("grant")) {
    return "grant";
  }
  if (raw.includes("role") || raw.includes("job")) {
    return "role";
  }
  // accelerator | fellowship | program | competition | venture-fund | resource
  return "program";
}

/**
 * Derive the stated-eligibility met/unmet split AND the honest caveat lines
 * from the target's own bar vs the builder context. This NEVER grades the
 * builder's work — `unmet` items quote what the TARGET requires.
 */
function deriveFitBreakdown(
  target: Target,
  ctxStage: string | undefined,
  ctxTags: string[],
  matchedTags: string[],
): { met: string[]; unmet: string[]; caveats: string[] } {
  const met: string[] = [];
  const unmet: string[] = [];
  const caveats: string[] = [];

  // Temporal eligibility.
  if (target.temporal === "past") {
    unmet.push("this round is over");
    caveats.push("Heads up: this round has closed — listed for reference.");
  }

  // Stage criterion (only when the target states a specific stage).
  if (target.stage !== "any") {
    const wantLabel =
      target.stage === "student" ? "students" : "early-stage founders";
    if (!ctxStage) {
      unmet.push(`open to ${wantLabel}`);
    } else if (ctxStage === target.stage) {
      met.push(`open to ${wantLabel} — that's you`);
    } else {
      unmet.push(`asks for ${wantLabel}`);
      caveats.push(
        `Worth a look, but it's aimed at ${wantLabel} — confirm you're eligible before applying.`,
      );
    }
  }

  // Skill/domain criterion (only when the target states specific tags).
  const targetSpecificTags = target.tags
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length > 0 && t !== "any");
  if (targetSpecificTags.length > 0) {
    if (matchedTags.length > 0) {
      met.push(`works in ${matchedTags.slice(0, 3).join(", ")}`);
    } else if (ctxTags.length > 0) {
      const list = targetSpecificTags.slice(0, 3).join(", ");
      unmet.push(`looks for ${list} work`);
      caveats.push(
        `This leans toward ${list} work, which isn't the focus of your record yet — a stretch, not a clean fit.`,
      );
    }
    // No ctx tags at all: we can't claim a match or a miss, so we stay silent
    // rather than inventing either side.
  }

  // Geography is informational, not a hard bar; surface local fit as a plus.
  if (target.geography === "wny-local") {
    met.push("based in Buffalo / WNY");
  }

  return { met, unmet, caveats };
}

/**
 * Map a scored `TargetMatch` into the inbox `Match` shape. Reasons combine the
 * matcher's positive one-liners with any honest caveats from the fit
 * breakdown, so a partial match reads truthfully.
 */
export function toMatch(m: TargetMatch, ctx: MatchContext): Match {
  const ctxTags = normalizeTags(ctx.tags);
  const ctxStage = ctx.stage?.trim() || undefined;
  const { met, unmet, caveats } = deriveFitBreakdown(
    m.target,
    ctxStage,
    ctxTags,
    m.matchedTags,
  );

  // Positive reasons first (from the scorer), then honest caveats. Drop the
  // bare "this round is over" scorer line — the caveat states it better.
  const positives = m.reasons.filter(
    (r) => r.trim().toLowerCase() !== "this round is over",
  );
  const reasons = [...positives, ...caveats];

  return {
    opportunity: {
      id: m.target.id,
      title: m.target.name,
      org: m.target.host,
      type: coarseType(m.target),
      deadline: m.target.when || null,
      url: m.target.sourceUrl,
      ...(m.target.location ? { location: m.target.location } : {}),
    },
    fit: { reasons, met, unmet },
  };
}

/**
 * End-to-end inbox query: pull supply from a pluggable `OpportunitySource`,
 * match + rank against the builder context, and return ready-to-render `Match`
 * records (best fit first). Resilient: an unwired/throwing source degrades to
 * the event rooms only, never a throw.
 */
export async function matchTargetsFromSource(
  ctx: MatchContext,
  opts: MatchOptions & { now?: Date; source?: OpportunitySource } = {},
): Promise<Match[]> {
  const now = opts.now ?? new Date();
  const ctxTags = normalizeTags(ctx.tags);
  const ctxStage = ctx.stage?.trim() || undefined;
  const ctxGeography = ctx.geography?.trim() || undefined;

  const targets = await allTargetsFromSource(opts.source, now);

  const matches: TargetMatch[] = targets.map((target) => {
    const { score, reasons, matchedTags } = scoreTarget(
      target,
      ctxTags,
      ctxStage,
      ctxGeography,
    );
    const { qualifies, gap } = deriveQualification(target, ctxStage, ctxTags);
    return { target, score, reasons, matchedTags, qualifies, gap };
  });

  matches.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    if (a.target.temporal === "past" && b.target.temporal !== "past") {
      return 1;
    }
    if (b.target.temporal === "past" && a.target.temporal !== "past") {
      return -1;
    }
    return a.target.name.localeCompare(b.target.name);
  });

  const ranked =
    typeof opts.limit === "number" && opts.limit >= 0
      ? matches.slice(0, opts.limit)
      : matches;

  return ranked.map((m) => toMatch(m, ctx));
}

// ── Context derivation ─────────────────────────────────────────────────────

/**
 * Build a match context from a builder + their projects. Tags are the union of
 * the builder's own tags and every project's primarySkills (deduped,
 * lowercased). Stage is read from track: a 'builder' leans 'student' when a
 * gradYear is present (still in school), else 'any'; an 'operator' maps to
 * 'early-founder'. Geography is always Buffalo-local for this product.
 */
export function deriveBuilderContext(
  builder: Pick<Builder, "track" | "gradYear"> & { tags?: string[] },
  projects: Pick<Project, "primarySkills">[],
): MatchContext {
  const projectSkills = projects.flatMap((p) => p.primarySkills ?? []);
  const tags = normalizeTags([...(builder.tags ?? []), ...projectSkills]);

  let stage: TargetStage;
  if (builder.track === "operator") {
    stage = "early-founder";
  } else if (typeof builder.gradYear === "number") {
    stage = "student";
  } else {
    stage = "any";
  }

  return { tags, stage, geography: "wny-local" };
}

/**
 * Match against the supply using an EVENT's own ecosystem-group tags as the
 * context (the zero-builder path — e.g. an unauthenticated "what fits this
 * room" query). Returns [] if the event id is unknown.
 */
export function matchForEvent(
  eventId: string,
  opts: MatchOptions & { now?: Date } = {},
): TargetMatch[] {
  const ctx = eventMatchContext(eventId);
  if (!ctx) {
    return [];
  }
  return matchTargets(ctx, opts);
}

/**
 * The match context implied by an event room's own ecosystem-group tags — the
 * zero-builder path ("what supply fits this room"). Returns null for an unknown
 * event id so callers can degrade to an empty result.
 */
export function eventMatchContext(eventId: string): MatchContext | null {
  const room = ROOMS.find((r) => r.id === eventId);
  if (!room) {
    return null;
  }
  const tags = ECOSYSTEM_GROUP_TAGS[room.ecosystemGroup] ?? [];
  return {
    tags,
    stage: stageFromTags(tags),
    geography: "wny-local",
  };
}
