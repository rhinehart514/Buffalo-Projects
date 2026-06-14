// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SYNTHESIS SERVICE
// The intelligence layer ON TOP of artifact extraction (Phase 1A). Takes a
// builder's raw dumped work items and synthesizes:
//   1. clusterProjects   — coherent clustered PROJECTS with per-project
//                          provenance        (Gemini-flash, cheap bulk pass)
//   2. synthesizeIdentity — a true through-line + a few honest stats
//                          (strong Claude, the moat moment)
//   3. frameProject      — lazy per-project framing variations
//                          (Gemini-flash, cheap)
//
// FLAT JSON everywhere (research: ~3% hallucination flat vs ~60% nested — the
// flat output shape IS the safety). NEVER fabricate a project/stat/persona —
// a fabricated project is as fatal as a fabricated grant. The honesty valve is
// `needsQuestion`: when synthesis is thin, ask one question, never invent a
// persona. Generate is INWARD (raw → structured record), never outward export.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { createMessage, extractJson, MODELS } from "./anthropicClient";
import { geminiGenerateJSON, isGeminiConfigured } from "./geminiClient";

import type {
  EvidenceTrack,
  FramingAngle,
  RawItem,
  SynthesisFraming,
  SynthesisIdentity,
  SynthesisProject,
  SynthesisStat,
} from "@/types/synthesis";

// Re-export configured checks so the route can degrade gracefully (mirrors
// isExtractionConfigured in artifactExtractionService).
export { isGeminiConfigured };

/** Whether the strong Claude pass (the through-line) can run. */
export function isIdentityConfigured(): boolean {
  return Boolean(process.env["ANTHROPIC_API_KEY"]);
}

const EVIDENCE_TRACKS: readonly EvidenceTrack[] = [
  "code",
  "product",
  "content",
  "service",
  "impact",
];

const FRAMING_ANGLES: readonly FramingAngle[] = ["build", "impact", "growth"];

// Cap the number of items we send to the model — the join dump is already
// bounded, but defend against a pathological paste.
const MAX_ITEMS = 40;
const MAX_FRAMINGS = 3;

// ── Item serialization ────────────────────────────────────────────────
// Each raw item is rendered with its stable id so the model can reference it in
// sourceItemIds. We send only the faithful, already-extracted fields — the
// model never sees raw HTML, only what extraction already vouched for.

interface SerializableItem {
  id: string;
  type: string;
  title: string;
  description?: string;
  sourceUrl?: string;
  evidenceLinks?: string[];
  category?: string;
}

function toSerializable(item: RawItem): SerializableItem {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    ...(item.description ? { description: item.description } : {}),
    ...(item.sourceUrl ? { sourceUrl: item.sourceUrl } : {}),
    ...(item.evidenceLinks && item.evidenceLinks.length > 0
      ? { evidenceLinks: item.evidenceLinks }
      : {}),
    ...(item.category ? { category: item.category } : {}),
  };
}

function serializeItems(items: RawItem[]): string {
  return JSON.stringify(items.slice(0, MAX_ITEMS).map(toSerializable), null, 2);
}

function clamp01(n: unknown, fallback = 0.5): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : fallback;
  return Math.min(1, Math.max(0, v));
}

function coerceEvidenceTrack(value: unknown): EvidenceTrack {
  return EVIDENCE_TRACKS.includes(value as EvidenceTrack)
    ? (value as EvidenceTrack)
    : "code";
}

// ──────────────────────────────────────────────────────────────────────
// 1 · CLUSTER  (Gemini-flash, one-shot, FLAT JSON, lean-merge)
// ──────────────────────────────────────────────────────────────────────

export const CLUSTER_SYSTEM_INSTRUCTION = `You group a Buffalo builder's raw work items into coherent PROJECTS for their record.

Rules:
- LEAN TOWARD MERGING. A repo + its live demo + a blog post about the same thing are ONE project, not three. Split only when items are clearly distinct work.
- Be strictly FAITHFUL. Never invent titles, metrics, dates, links, or descriptions that are not supported by the items. Use the builder's own words where you can.
- Every project must list the ids of the raw items it was built from — this is its provenance. An id may belong to only one project.
- Tag each project with an evidenceTrack: "code" (software/repos), "product" (a shipped product/startup), "content" (writing/media/docs), "service" (client/operator/community work), or "impact" (civic/research/outcomes). Pick the closest single track.
- confidence is 0..1 — how sure you are the grouping is right.
- Output FLAT JSON only. No nested objects beyond the arrays specified. No prose outside the JSON.`;

interface ClusterModelProject {
  id?: string;
  title?: string;
  description?: string;
  sourceItemIds?: unknown;
  evidenceTrack?: string;
  tags?: unknown;
  confidence?: unknown;
}

interface ClusterModelOutput {
  projects?: ClusterModelProject[];
  unmergedItemIds?: unknown;
}

export interface ClusterOptions {
  model?: string;
}

export interface ClusterResult {
  projects: SynthesisProject[];
  unmergedItemIds: string[];
}

export function buildClusterPrompt(items: RawItem[]): string {
  return `Here are the builder's raw work items (already extracted, faithful):

${serializeItems(items)}

Group them into coherent projects. Return JSON with exactly this flat shape:
{
  "projects": [
    {
      "id": "a short stable id for this project (e.g. p1, p2)",
      "title": "the project's name, from the items (max 90 chars)",
      "description": "one or two faithful sentences on what it is (max 300 chars)",
      "sourceItemIds": ["the ids of the raw items this project was built from"],
      "evidenceTrack": "code | product | content | service | impact",
      "tags": ["up to 6 concrete topics/tools/skills present in the items"],
      "confidence": 0.0
    }
  ],
  "unmergedItemIds": ["ids of any items that don't belong to a project"]
}

Use only facts found in the items. Lean toward merging.`;
}

/**
 * Cluster raw items into coherent projects. One-shot Gemini-flash. Faithful —
 * every project references only ids that were in the input; ids the model
 * dropped or invented are reconciled here so provenance never lies.
 */
export async function clusterProjects(
  items: RawItem[],
  opts: ClusterOptions = {},
): Promise<ClusterResult> {
  if (!isGeminiConfigured()) {
    throw new Error("Synthesis is not available (GEMINI_API_KEY not set).");
  }
  if (items.length === 0) {
    return { projects: [], unmergedItemIds: [] };
  }

  const validIds = new Set(items.slice(0, MAX_ITEMS).map((i) => i.id));

  const out = await geminiGenerateJSON<ClusterModelOutput>({
    systemInstruction: CLUSTER_SYSTEM_INSTRUCTION,
    prompt: buildClusterPrompt(items),
    maxOutputTokens: 2048,
    temperature: 0.2,
    thinkingBudget: 0,
    ...(opts.model ? { model: opts.model } : {}),
  });

  return reconcileClusterOutput(out, validIds);
}

/**
 * Reconcile the model's output against the real input ids so provenance is
 * always truthful: drop sourceItemIds the model invented, drop projects left
 * with no real items, and recover any items the model forgot as unmerged.
 * Exported for unit testing the guard path without a live model call.
 */
export function reconcileClusterOutput(
  out: ClusterModelOutput,
  validIds: Set<string>,
): ClusterResult {
  const rawProjects = Array.isArray(out.projects) ? out.projects : [];
  const claimed = new Set<string>();
  const projects: SynthesisProject[] = [];

  rawProjects.forEach((p, index) => {
    const title =
      typeof p.title === "string" ? p.title.trim().slice(0, 90) : "";
    if (!title) {
      return;
    }
    // Keep only ids that were really in the input and not already claimed by an
    // earlier project (an id belongs to exactly one project).
    const sourceItemIds = (
      Array.isArray(p.sourceItemIds) ? p.sourceItemIds : []
    )
      .filter((id): id is string => typeof id === "string")
      .filter((id) => validIds.has(id) && !claimed.has(id));
    if (sourceItemIds.length === 0) {
      // A project with no real provenance is not a real project — drop it.
      return;
    }
    sourceItemIds.forEach((id) => claimed.add(id));

    const tags = (Array.isArray(p.tags) ? p.tags : [])
      .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      .map((t) => t.trim())
      .slice(0, 6);

    projects.push({
      id:
        typeof p.id === "string" && p.id.trim() ? p.id.trim() : `p${index + 1}`,
      title,
      description:
        typeof p.description === "string"
          ? p.description.trim().slice(0, 300)
          : "",
      sourceItemIds,
      evidenceTrack: coerceEvidenceTrack(p.evidenceTrack),
      tags,
      confidence: clamp01(p.confidence),
    });
  });

  // Any input id never claimed by a project is unmerged — recover it even if
  // the model omitted it, so no real work silently disappears.
  const unmergedItemIds = [...validIds].filter((id) => !claimed.has(id));

  return { projects, unmergedItemIds };
}

// ──────────────────────────────────────────────────────────────────────
// 2 · THROUGH-LINE / IDENTITY  (strong Claude, FLAT JSON, the moat moment)
// ──────────────────────────────────────────────────────────────────────

// Strong model — this is the product's first impression. SONNET is the
// strongest model wired in anthropicClient (no Opus const exists there yet).
const IDENTITY_MODEL = MODELS.SONNET;

export interface IdentityOptions {
  /** 0..1 self-placed stage slider. Soft signal. */
  stageSlider?: number;
  /** A light, forward-looking signal of what the builder wants. Flavors only. */
  intent?: string;
}

export const IDENTITY_SYSTEM_PROMPT = `You are Buffalo Projects' synthesis engine writing a builder's identity read — the first thing they see after their scattered work assembles into a record. This is "your AI reading you," so it must feel insightful and TRUE, never templated.

Rules:
- Say only what the work EARNS. Be specific and true. Never invent a persona, a project, a metric, or a thread that the items don't support.
- HONESTY VALVE: if there is no real through-line — too few items, or unrelated scraps — set needsQuestion to true and ask ONE sharp, warm question instead of fabricating a read. A thin record becomes a quick human moment, never a manufactured persona.
- Stats must be TRUE and derivable from the items (e.g. "7 shipped", "busiest in March", "civic + code"). Up to 3. If you can't derive a real stat, return fewer — never pad.
- REGISTER scales the voice. register = the MORE GENEROUS of the stage slider and the weight of the work (a humble builder who brought heavy work gets the credible register anyway; nobody is under-treated for modesty). Established/high register → understated, credible, peer-to-peer. Emerging/low register → warm, forward-looking, "chapter one" — never bottom-of-a-ladder.
- WHOLESOME tone throughout. No ranking, no scoring, no hype.
- Output FLAT JSON only. No nested objects beyond the stats array. No prose outside the JSON.`;

interface IdentityModelOutput {
  register?: unknown;
  throughLine?: unknown;
  stats?: unknown;
  needsQuestion?: unknown;
  question?: unknown;
}

/** Heuristic work-weight 0..1 from the items — the modesty corroboration. */
export function workWeight(
  items: RawItem[],
  projects: SynthesisProject[],
): number {
  // Weight rises with the amount and richness of real work: number of distinct
  // projects, number of source items, and how many carry live evidence links.
  const projectScore = Math.min(projects.length / 5, 1); // ~5 projects = full
  const itemScore = Math.min(items.length / 10, 1); // ~10 items = full
  const evidenced = items.filter(
    (i) => i.sourceUrl || (i.evidenceLinks && i.evidenceLinks.length > 0),
  ).length;
  const evidenceScore = items.length ? evidenced / items.length : 0;
  return clamp01(projectScore * 0.4 + itemScore * 0.35 + evidenceScore * 0.25);
}

export function buildIdentityPrompt(
  items: RawItem[],
  projects: SynthesisProject[],
  opts: IdentityOptions,
): string {
  const stageSlider = clamp01(opts.stageSlider, 0.3);
  const weight = workWeight(items, projects);
  const register = Math.max(stageSlider, weight);

  const projectSummary = projects.map((p) => ({
    title: p.title,
    description: p.description,
    evidenceTrack: p.evidenceTrack,
    tags: p.tags,
    sourceCount: p.sourceItemIds.length,
  }));

  return `The builder's synthesized projects:
${JSON.stringify(projectSummary, null, 2)}

Their raw work items (for grounding the stats):
${serializeItems(items)}

Signals:
- stage slider (self-placed, 0=just starting, 1=established): ${stageSlider.toFixed(2)}
- work-weight (derived from the work itself, 0..1): ${weight.toFixed(2)}
- register to write at (the more generous of the two): ${register.toFixed(2)}
${opts.intent ? `- what they want next (flavor only, do not fork the read): ${opts.intent}` : ""}

Write the identity read. Return JSON with exactly this flat shape:
{
  "register": ${register.toFixed(2)},
  "throughLine": "one true, specific, wholesome sentence on who they are as a builder",
  "stats": [ { "label": "short label", "value": "a TRUE value from the work" } ],
  "needsQuestion": false,
  "question": "present ONLY if needsQuestion is true: one sharp warm question"
}

Use only facts the items earn. If there is no real thread, set needsQuestion true and ask one question instead.`;
}

/**
 * Synthesize the identity read. Strong Claude (the moat moment). Register is
 * always recomputed server-side as max(stageSlider, work-weight) so the model
 * cannot under- or over-claim the register — the model writes the voice, the
 * server owns the number.
 */
export async function synthesizeIdentity(
  items: RawItem[],
  projects: SynthesisProject[],
  opts: IdentityOptions = {},
): Promise<SynthesisIdentity> {
  if (!isIdentityConfigured()) {
    throw new Error(
      "Identity synthesis is not available (ANTHROPIC_API_KEY not set).",
    );
  }

  const stageSlider = clamp01(opts.stageSlider, 0.3);
  const register = Math.max(stageSlider, workWeight(items, projects));

  const result = await createMessage({
    model: IDENTITY_MODEL,
    systemPrompt: IDENTITY_SYSTEM_PROMPT,
    userMessage: buildIdentityPrompt(items, projects, opts),
    maxTokens: 700,
    temperature: 0.6,
  });

  const parsed = extractJson<IdentityModelOutput>(result.content);
  return normalizeIdentity(parsed, register);
}

/**
 * Normalize + guard the model's identity output. The server owns `register`;
 * the model owns the voice. needsQuestion is honored as the honesty valve.
 * Exported for unit testing the guard path without a live model call.
 */
export function normalizeIdentity(
  parsed: IdentityModelOutput,
  register: number,
): SynthesisIdentity {
  const throughLine =
    typeof parsed.throughLine === "string" ? parsed.throughLine.trim() : "";

  const stats: SynthesisStat[] = (
    Array.isArray(parsed.stats) ? parsed.stats : []
  )
    .filter(
      (s): s is { label: unknown; value: unknown } =>
        Boolean(s) && typeof s === "object",
    )
    .map((s) => ({
      label: typeof s.label === "string" ? s.label.trim() : "",
      value: typeof s.value === "string" ? s.value.trim() : "",
    }))
    .filter((s) => s.label && s.value)
    .slice(0, 3);

  const question =
    typeof parsed.question === "string" ? parsed.question.trim() : "";

  // The valve fires when the model says so OR when the read came back empty —
  // an empty through-line with no question would be a hollow reveal, so we
  // degrade to a question rather than ship nothing.
  const needsQuestion =
    parsed.needsQuestion === true || (!throughLine && stats.length === 0);

  return {
    register: clamp01(register),
    throughLine,
    stats,
    needsQuestion,
    ...(needsQuestion
      ? {
          question:
            question ||
            "Tell me one thing you're most proud of building — what was it?",
        }
      : {}),
  };
}

// ──────────────────────────────────────────────────────────────────────
// 3 · FRAMING VARIATIONS  (Gemini-flash, lazy, per foregrounded project)
// ──────────────────────────────────────────────────────────────────────

export const FRAMING_SYSTEM_INSTRUCTION = `You write short alternative framings of ONE of a builder's projects for Buffalo Projects — so they can pick the angle that's truest to them, instead of facing an empty text box.

Rules:
- Write 2-3 framings, one per angle: "build" (what was made / how), "impact" (who it helped / the outcome), "growth" (what it shows about the builder).
- Each framing is ONE sentence, at most. Plain English.
- Be strictly FAITHFUL — never invent metrics, outcomes, or claims the project doesn't support. If an angle isn't earned by the project, skip it rather than fabricate.
- Output FLAT JSON only. No prose outside the JSON.`;

interface FramingModelOutput {
  framings?: Array<{ angle?: unknown; text?: unknown }>;
}

export interface FrameOptions {
  model?: string;
}

export function buildFramingPrompt(
  project: SynthesisProject,
  items: RawItem[],
): string {
  const sourceItems = items.filter((i) => project.sourceItemIds.includes(i.id));

  return `The project:
${JSON.stringify(
  {
    title: project.title,
    description: project.description,
    evidenceTrack: project.evidenceTrack,
    tags: project.tags,
  },
  null,
  2,
)}

Its source work items:
${JSON.stringify(sourceItems.map(toSerializable), null, 2)}

Return JSON with exactly this flat shape:
{
  "framings": [
    { "angle": "build", "text": "one faithful sentence" },
    { "angle": "impact", "text": "one faithful sentence" },
    { "angle": "growth", "text": "one faithful sentence" }
  ]
}

Skip any angle the project doesn't honestly support. Use only facts from the project and its items.`;
}

/**
 * Generate 2-3 faithful framings for one foregrounded project. Cheap
 * Gemini-flash. Only angles the model returns with real text survive the guard.
 */
export async function frameProject(
  project: SynthesisProject,
  items: RawItem[],
  opts: FrameOptions = {},
): Promise<SynthesisFraming> {
  if (!isGeminiConfigured()) {
    throw new Error("Framing is not available (GEMINI_API_KEY not set).");
  }

  const out = await geminiGenerateJSON<FramingModelOutput>({
    systemInstruction: FRAMING_SYSTEM_INSTRUCTION,
    prompt: buildFramingPrompt(project, items),
    maxOutputTokens: 512,
    temperature: 0.4,
    thinkingBudget: 0,
    ...(opts.model ? { model: opts.model } : {}),
  });

  return normalizeFraming(out, project.id);
}

/**
 * Guard the framing output: keep only known angles with real text, dedupe by
 * angle, cap at MAX_FRAMINGS. Exported for unit testing without a live call.
 */
export function normalizeFraming(
  out: FramingModelOutput,
  projectId: string,
): SynthesisFraming {
  const seen = new Set<FramingAngle>();
  const framings = (Array.isArray(out.framings) ? out.framings : [])
    .map((f) => ({
      angle: f.angle,
      text: typeof f.text === "string" ? f.text.trim() : "",
    }))
    .filter(
      (f): f is { angle: FramingAngle; text: string } =>
        FRAMING_ANGLES.includes(f.angle as FramingAngle) && f.text.length > 0,
    )
    .filter((f) => {
      if (seen.has(f.angle)) {
        return false;
      }
      seen.add(f.angle);
      return true;
    })
    .slice(0, MAX_FRAMINGS);

  return { projectId, framings };
}
