// The shared matching spine for the routing record: it normalizes the two
// hand-seeded Buffalo supply corpora — opportunities (grants, programs,
// fellowships, accelerators, competitions) and events (rooms) — into one
// `Target` shape, then deterministically matches and ranks them against a
// builder's record (or against an event's own audience).
//
// MATCHER ROLES (Phase 3 — agent-as-matcher).
//   - PRIMARY matcher (when an agent is connected): the builder's OWN external
//     agent reasons about fit over (a) the builder's structured record signal
//     and (b) the freshness-stamped corpus, both handed to it through the MCP
//     read tools. Its reasoning runs on the USER's inference ($0 to us) and is
//     self-explaining ("this fits because…"), richer than tag overlap. The
//     agent can hand a reasoned assessment back through `/api/targets` (POST),
//     where `validateAgentAssessment` checks it against the verified-open
//     corpus and normalizes it into an honest, agent-attributed `Match`.
//   - FALLBACK matcher (the in-app, pre-agent path): `matchTargets` /
//     `matchTargetsFromSource` below — the deterministic keyword matcher. It is
//     the IN-APP FALLBACK shown before an external agent is connected, NOT the
//     primary matcher. Its behavior is unchanged and fully test-covered.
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
  // The raw curated corpus row. Aliased to `OpportunityRow` so the normalized,
  // matcher-facing shape below can take the canonical `Opportunity` name
  // (ubiquitous-language: "opportunity" is the one word for this object).
  type Opportunity as OpportunityRow,
  type OpportunitySource,
} from "@/data/buffalo-opportunities";
import { effectiveStatus } from "@/lib/opportunityFreshness";
import type { Builder, Project } from "@/types/domain";

// ── Unified target shape ──────────────────────────────────────────────────

export type TargetKind = "event" | "opportunity";

export type TargetGeography = "wny-local" | "ny-state" | "national" | "unknown";

export type TargetStage = "student" | "early-founder" | "any";

export type TargetTemporal = "upcoming" | "past" | "rolling" | "unknown";

/**
 * One normalized supply item — an event room or an opportunity — flattened so
 * the matcher and the UI can treat both the same way. Canonical name per the
 * ubiquitous-language contract: this object is an "opportunity".
 */
export interface Opportunity {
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
  /**
   * Verification/status text, surfaced truthfully. For opportunities this is
   * the EFFECTIVE status — date math flips a past-deadline listing to over even
   * if the corpus row still read open — so a passed listing never reads as open.
   */
  status: string;
  /**
   * ISO date the listing was last verified open ('YYYY-MM-DD'), or null. A
   * visible trust signal ("verified open as of DATE"); never invented.
   */
  lastVerified: string | null;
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

/**
 * @deprecated Use `Opportunity`. "target" is retired from the public surface
 * (it lives on only in this file's internal matcher-math). Kept as a thin alias
 * for one release so external importers don't hard-break.
 */
export type Target = Opportunity;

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
  opp: OpportunityRow,
  now: Date = new Date(),
): Opportunity {
  // Reconcile the corpus status to its effective (date-aware) status FIRST, so
  // a listing whose ISO deadline has already passed can never surface or rank
  // as open — even if the generated row still reads 'open-2026'/'final-cycle-*'.
  const status = effectiveStatus(opp, now);

  let temporal: TargetTemporal;
  if (statusIsOver(status)) {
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
  } else if (statusIsUnverified(status)) {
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
    status,
    lastVerified: opp.lastVerified ?? null,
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
    lastVerified: null,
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
 * The FALLBACK matcher. Deterministic, explainable, no AI, no network. Ranks
 * every target by tag overlap + stage fit + local boost + priority; targets
 * whose status reads as over are forced past and sink below the live set.
 * `qualifies`/`gap` come only from the target's own stated bar.
 *
 * This is the IN-APP fallback used before the builder connects an external
 * agent. When an agent IS connected it reasons over the same corpus (handed to
 * it via the MCP read tools) and can produce richer, self-explaining matches;
 * this keyword path is what renders until then.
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
  /** ISO date the listing was last verified open, or null. A trust signal. */
  lastVerified?: string | null;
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
      lastVerified: m.target.lastVerified,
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

// ── Agent-as-matcher: rich reasoning packet ─────────────────────────────────
//
// When the builder has connected their own external agent, THAT agent is the
// primary matcher. It does not run our keyword scorer; it reasons over the raw
// signal. These helpers shape the signal it needs into one honest packet:
//   - the builder's structured record (tags, stage, geography, recent shipped
//     work) — what the builder brings;
//   - every LIVE target with freshness (lastVerified + derived effective
//     status/temporal) and its own stated bar (eligibility tags/stage) — the
//     why-axes the agent reasons against.
// Reasoning runs on the USER's inference, so it is $0 to us and self-explaining.
// The packet only ever contains REAL corpus rows — it never fabricates supply,
// and closed/over rows are excluded from the actionable set so the agent is
// never nudged to route a builder to something that has passed.

/** One recent piece of shipped work, flattened for an agent to reason over. */
export interface AgentRecordWork {
  title: string;
  /** Optional one-line note/summary of what shipped. */
  note?: string;
  /** Verbatim source link when one exists (repo, demo, doc). */
  sourceUrl?: string;
}

/**
 * The builder's record signal as the agent sees it — richer than the keyword
 * `MatchContext`: tags + stage + geography PLUS the shipped-work trail and a
 * project count, so the agent can reason about domain fit and momentum, not
 * just tag overlap.
 */
export interface AgentRecordSignal {
  tags: string[];
  stage: string;
  geography: string;
  projectCount: number;
  recentWork: AgentRecordWork[];
}

/**
 * One target as the agent reads it for reasoning: the public fields plus the
 * explicit why-axes (the stated bar) the agent should weigh. No score — the
 * agent forms its own judgment. Only LIVE targets appear here.
 */
export interface AgentTargetSignal {
  id: string;
  kind: TargetKind;
  name: string;
  host: string;
  blurb: string;
  /** Coarse inbox-facing kind ('grant'|'program'|'event'|'hackathon'|'role'). */
  type: MatchOpportunityType;
  /** The target's OWN stated skill/domain tags (quoted, never our judgment). */
  statedTags: string[];
  /** The stage the target states it's for. */
  statedStage: TargetStage;
  geography: TargetGeography;
  /** Verbatim deadline/cadence text. */
  when: string;
  /** Derived effective (date-aware) status. */
  status: string;
  temporal: TargetTemporal;
  /** ISO date last verified open, or null — a freshness/trust signal. */
  lastVerified: string | null;
  url: string;
  location?: string;
  /**
   * The explicit axes the agent should reason over for THIS target, each
   * phrased as the target's own bar. The agent decides fit; we just name the
   * dimensions so its "why" is grounded in real eligibility, not invented.
   */
  whyAxes: {
    domain: string;
    stage: string;
    geography: string;
    timing: string;
  };
}

/** A target reads as live (actionable) when it is not over and not unknown. */
function targetIsLive(target: Target): boolean {
  return target.temporal !== "past" && target.temporal !== "unknown";
}

function targetWhyAxes(target: Target): AgentTargetSignal["whyAxes"] {
  const specificTags = target.tags.filter((t) => t !== "any");
  return {
    domain:
      specificTags.length > 0
        ? `Looks for ${specificTags.slice(0, 4).join(", ")} work`
        : "Open to any domain",
    stage:
      target.stage === "any"
        ? "Open to any stage"
        : target.stage === "student"
          ? "Aimed at students"
          : "Aimed at early-stage founders",
    geography:
      target.geography === "wny-local"
        ? "Buffalo / WNY"
        : target.geography === "ny-state"
          ? "New York State"
          : target.geography === "national"
            ? "National"
            : "Geography unstated",
    timing:
      target.temporal === "rolling"
        ? "Open now (rolling)"
        : target.temporal === "upcoming"
          ? `Upcoming — ${target.when}`
          : target.when,
  };
}

/** Map one live `Target` into the agent's reasoning signal. */
function toAgentTargetSignal(target: Target): AgentTargetSignal {
  return {
    id: target.id,
    kind: target.kind,
    name: target.name,
    host: target.host,
    blurb: target.blurb,
    type: coarseType(target),
    statedTags: target.tags,
    statedStage: target.stage,
    geography: target.geography,
    when: target.when,
    status: target.status,
    temporal: target.temporal,
    lastVerified: target.lastVerified,
    url: target.sourceUrl,
    ...(target.location ? { location: target.location } : {}),
    whyAxes: targetWhyAxes(target),
  };
}

/**
 * Build the agent's record signal from a builder + projects. Extends
 * `deriveBuilderContext` with the shipped-work trail the agent reasons over.
 * `recentWork` is supplied by the caller (it owns the work-entry read); when
 * absent the signal still carries tags/stage/geography so the agent can reason
 * on the record shape alone.
 */
export function deriveAgentRecordSignal(
  builder: Pick<Builder, "track" | "gradYear"> & { tags?: string[] },
  projects: Pick<Project, "primarySkills">[],
  recentWork: AgentRecordWork[] = [],
): AgentRecordSignal {
  const ctx = deriveBuilderContext(builder, projects);
  return {
    tags: ctx.tags ?? [],
    stage: ctx.stage ?? "any",
    geography: ctx.geography ?? "wny-local",
    projectCount: projects.length,
    recentWork: recentWork.slice(0, 10),
  };
}

/**
 * The full reasoning packet the agent reads to act as the primary matcher: the
 * builder's record signal + the LIVE target set with freshness + why-axes, plus
 * a short instruction naming the honesty rules. Pure + deterministic; supply
 * comes from a pluggable source (resilient to a throwing/unwired source). The
 * agent reasons over this on the USER's inference — we run no model here.
 */
export async function buildAgentMatchPacket(
  record: AgentRecordSignal,
  opts: { now?: Date; source?: OpportunitySource; limit?: number } = {},
): Promise<{
  record: AgentRecordSignal;
  targets: AgentTargetSignal[];
  instruction: string;
  honesty: string[];
}> {
  const now = opts.now ?? new Date();
  const targets = await allTargetsFromSource(opts.source, now);
  // Only LIVE supply enters the agent's actionable set — a passed/closed or
  // unverifiable-undated listing is never offered for routing.
  const live = targets.filter(targetIsLive).map(toAgentTargetSignal);
  const capped =
    typeof opts.limit === "number" && opts.limit >= 0
      ? live.slice(0, opts.limit)
      : live;
  return {
    record,
    targets: capped,
    instruction:
      "You are this builder's matcher. Reason about which of these real, currently-open Buffalo targets actually fit THIS builder's record — weigh each target's whyAxes (domain, stage, geography, timing) against the builder's tags, stage, and recent shipped work. Explain each match in one honest line ('this fits because…'), and name any gap to the target's OWN stated bar. Rank by genuine fit, not tag-count.",
    honesty: [
      "Only these listed targets exist — never invent an opportunity, deadline, or eligibility.",
      "Every target here is verified-open as of its lastVerified date; do not present a closed or past target as open.",
      "Describe fit and gaps from the target's own stated bar — never score the quality of the builder's work.",
    ],
  };
}

// ── Agent-as-matcher: reasoned-assessment write-back ────────────────────────
//
// SCOPE (documented): rich-read is the core (above). Write-back is a STATELESS
// validation/normalization step — NOT a new stored shape. We deliberately do
// not persist agent assessments here: that would require a new Firestore
// collection/field, which is out of this task's boundary. Instead, when the
// agent hands back a reasoned match, we validate it against the verified-open
// corpus and normalize it into the same honest `Match` shape the inbox already
// renders — tagged agent-sourced. This keeps it $0, idempotent (a pure function
// of its input + the corpus), and honest (a fabricated or closed opportunityId
// is rejected, never surfaced).

/** What the agent hands back: its reasoned match for one real opportunity. */
export interface AgentMatchAssessment {
  /** Must be the id of a REAL, currently-live target in the corpus. */
  opportunityId: string;
  /** The agent's "why this fits" lines — its self-explaining reasoning. */
  why: string[];
  /**
   * The agent's coarse fit read. 'strong' | 'partial' | 'stretch' — used only
   * for ordering/labeling, never as a quality score of the builder.
   */
  fit?: "strong" | "partial" | "stretch";
  /** Optional honest caveat (e.g. the gap to the target's own bar). */
  caveat?: string;
}

/** An agent assessment normalized into an inbox `Match`, tagged agent-sourced. */
export interface AgentMatch extends Match {
  /** Always 'agent' — distinguishes this from a keyword-fallback match. */
  source: "agent";
  /** Carried through so the inbox can label/order strong vs stretch fits. */
  fit: MatchFit & { agentFit: "strong" | "partial" | "stretch" };
}

export interface ValidateAgentAssessmentResult {
  /** Normalized, corpus-validated matches (input order preserved). */
  matches: AgentMatch[];
  /** Assessments that referenced an unknown or non-live target, with why. */
  rejected: Array<{ opportunityId: string; reason: string }>;
}

const AGENT_FIT_RANK: Record<
  NonNullable<AgentMatchAssessment["fit"]>,
  number
> = {
  strong: 0,
  partial: 1,
  stretch: 2,
};

function cleanLines(values: readonly unknown[] | undefined): string[] {
  return (values ?? [])
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter((v) => v.length > 0)
    .slice(0, 8);
}

/**
 * Validate + normalize the agent's reasoned assessments against the live
 * corpus. An assessment whose `opportunityId` is not a real, currently-live
 * target is REJECTED (never rendered) — this is the fabrication guard: the
 * agent's reasoning can only attach to supply that actually exists and is open.
 * Surviving assessments become agent-sourced `Match` records carrying the
 * agent's own "why" lines, ordered strong → stretch.
 *
 * Stateless + idempotent: same input + same corpus → same output. Nothing is
 * persisted; the caller renders the result directly.
 */
export async function validateAgentAssessments(
  assessments: AgentMatchAssessment[],
  opts: { now?: Date; source?: OpportunitySource } = {},
): Promise<ValidateAgentAssessmentResult> {
  const now = opts.now ?? new Date();
  const targets = await allTargetsFromSource(opts.source, now);
  const liveById = new Map(
    targets.filter(targetIsLive).map((t) => [t.id, t] as const),
  );

  const matches: AgentMatch[] = [];
  const rejected: ValidateAgentAssessmentResult["rejected"] = [];
  const seen = new Set<string>();

  for (const assessment of assessments) {
    const id = assessment.opportunityId?.trim();
    if (!id) {
      rejected.push({ opportunityId: "", reason: "missing opportunityId" });
      continue;
    }
    // Idempotency: one match per opportunity, first reasoning wins.
    if (seen.has(id)) {
      continue;
    }
    const target = liveById.get(id);
    if (!target) {
      // The fabrication / staleness guard: the agent referenced something that
      // is not a real, currently-open target. We never render it.
      rejected.push({
        opportunityId: id,
        reason: targets.some((t) => t.id === id)
          ? "target is closed or past — not surfaced as open"
          : "no such opportunity in the verified corpus",
      });
      continue;
    }
    seen.add(id);

    const fit = assessment.fit ?? "partial";
    const reasons = cleanLines(assessment.why);
    const caveat = assessment.caveat?.trim();
    if (caveat) {
      reasons.push(caveat);
    }

    matches.push({
      source: "agent",
      opportunity: {
        id: target.id,
        title: target.name,
        org: target.host,
        type: coarseType(target),
        deadline: target.when || null,
        lastVerified: target.lastVerified,
        url: target.sourceUrl,
        ...(target.location ? { location: target.location } : {}),
      },
      fit: {
        // The agent's reasoning carries the "why"; we don't re-derive a keyword
        // met/unmet split for an agent match — its lines ARE the explanation.
        reasons,
        met: [],
        unmet: [],
        agentFit: fit,
      },
    });
  }

  matches.sort(
    (a, b) => AGENT_FIT_RANK[a.fit.agentFit] - AGENT_FIT_RANK[b.fit.agentFit],
  );

  return { matches, rejected };
}
