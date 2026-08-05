// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ARTIFACT EXTRACTION SERVICE
// Gemini-backed extraction of an uploaded document (résumé, project doc,
// README, screenshot) into one structured work source. Distinct from
// artifactParserService, which is pure fetch/heuristic on text + URLs.
// Faithful by instruction: never invents projects, metrics, or links.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { ParsedArtifact } from "./artifactParserService";
import { geminiGenerateJSON, isGeminiConfigured } from "./geminiClient";

import type { ProjectCategory } from "@/types/domain";

const CATEGORIES: readonly ProjectCategory[] = [
  "software",
  "startup",
  "design",
  "research",
  "ai-workflow",
  "business",
  "community",
  "indie",
  "open-source",
  "creative",
  "small-business",
  "food-bev",
  "retail",
  "services",
  "nonprofit",
  "other",
];

/** MIME types Gemini can read inline for extraction. */
const EXTRACTABLE_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/markdown",
] as const;

export function isExtractableMimeType(mime: string): boolean {
  return (EXTRACTABLE_MIME_TYPES as readonly string[]).includes(mime);
}

export function isExtractionConfigured(): boolean {
  return isGeminiConfigured();
}

const SYSTEM_INSTRUCTION = `You extract a builder's work from an uploaded document — often a résumé, a project write-up, a README, or a screenshot — into ONE structured work source for Buffalo Projects.

Rules:
- Be strictly faithful to the document. Never invent projects, employers, metrics, dates, or links that are not present.
- Choose the single most significant or most recent project/role as the primary work source.
- Prefer the builder's own words for the description; keep it concrete.
- If a field is not present in the document, return "" or [] or null. Do not guess.`;

interface GeminiArtifact {
  title?: string;
  description?: string;
  category?: string | null;
  skills?: string[];
  evidenceLinks?: string[];
  kind?: "resume" | "project" | "document";
}

export interface FileExtractionInput {
  /** base64-encoded file bytes, no `data:` prefix. */
  data: string;
  mimeType: string;
  filename?: string;
}

/**
 * Extract a single ParsedArtifact from an uploaded file via Gemini.
 * Throws if Gemini is not configured or the call fails — the caller decides
 * how to degrade (the join flow falls back to manual entry).
 */
export async function extractArtifactFromFile(
  input: FileExtractionInput,
): Promise<ParsedArtifact> {
  if (!isGeminiConfigured()) {
    throw new Error("Extraction is not available (GEMINI_API_KEY not set).");
  }

  const prompt = `Document filename: ${input.filename ?? "upload"}.

Return JSON with exactly these keys:
{
  "title": concise name of the most significant project or role (max 80 chars),
  "description": one or two sentences on what it is and its impact (max 300 chars),
  "category": one of [${CATEGORIES.join(", ")}] or null,
  "skills": up to 8 concrete tools, technologies, or skills named in the document,
  "evidenceLinks": any URLs present (repos, demos, live sites, profiles), most relevant first,
  "kind": "resume" | "project" | "document"
}

Use only facts found in the document.`;

  const out = await geminiGenerateJSON<GeminiArtifact>({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    file: { mimeType: input.mimeType, data: input.data },
    maxOutputTokens: 800,
    temperature: 0.1,
    // Deterministic extraction — disable thinking so the full token budget
    // goes to the JSON, not hidden reasoning (which otherwise truncates it).
    thinkingBudget: 0,
  });

  const title =
    (out.title ?? "").trim().slice(0, 120) ||
    (input.filename ?? "Uploaded work").replace(/\.[a-z0-9]+$/i, "");
  const description = (out.description ?? "").trim().slice(0, 400);

  const evidenceLinks = (
    Array.isArray(out.evidenceLinks) ? out.evidenceLinks : []
  )
    .filter(
      (u): u is string => typeof u === "string" && /^https?:\/\//i.test(u),
    )
    .slice(0, 6);

  const skills = (Array.isArray(out.skills) ? out.skills : [])
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    .map((s) => s.trim())
    .slice(0, 8);

  const category =
    out.category && (CATEGORIES as readonly string[]).includes(out.category)
      ? (out.category as ProjectCategory)
      : undefined;

  // No dedicated skills field on ParsedArtifact — surface them in the
  // description tail when the model returned skills but no prose.
  const finalDescription =
    description || (skills.length ? skills.join(", ") : "");

  return {
    type: "text",
    title,
    description: finalDescription,
    sourceUrl: evidenceLinks[0],
    evidenceLinks: evidenceLinks.length > 0 ? evidenceLinks : undefined,
    category,
    enriched: Boolean((out.title ?? "").trim()),
  };
}

// ── Multi-candidate extraction ────────────────────────────────────────
// A résumé or portfolio usually holds several distinct projects/roles. The
// single-artifact path above collapses them to the most significant one; this
// path returns each as its own candidate so the builder can pick which to keep.

const MULTI_SYSTEM_INSTRUCTION = `You extract a builder's work from an uploaded document — often a résumé, a portfolio, a project write-up, or a screenshot — into a LIST of distinct work items for Buffalo Projects.

Rules:
- Be strictly faithful to the document. Never invent projects, employers, metrics, dates, or links that are not present.
- Return ONE entry per distinct project, product, or role. Do not merge unrelated work into a single entry, and do not split one project into many.
- Order entries by significance or recency, most important first.
- Prefer the builder's own words for each description; keep it concrete.
- If a field is not present for an entry, return "" or [] or null. Do not guess.`;

const MAX_CANDIDATES = 12;

function looksLikeGitHub(url: string | undefined): boolean {
  return Boolean(
    url && /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+/i.test(url),
  );
}

function toParsedArtifact(out: GeminiArtifact): ParsedArtifact | null {
  const title = (out.title ?? "").trim().slice(0, 120);
  if (!title) {
    return null;
  }
  const description = (out.description ?? "").trim().slice(0, 400);
  const evidenceLinks = (
    Array.isArray(out.evidenceLinks) ? out.evidenceLinks : []
  )
    .filter(
      (u): u is string => typeof u === "string" && /^https?:\/\//i.test(u),
    )
    .slice(0, 6);
  const skills = (Array.isArray(out.skills) ? out.skills : [])
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    .map((s) => s.trim())
    .slice(0, 8);
  const category =
    out.category && (CATEGORIES as readonly string[]).includes(out.category)
      ? (out.category as ProjectCategory)
      : undefined;
  const githubLink = evidenceLinks.find(looksLikeGitHub);

  return {
    type: githubLink ? "github" : "text",
    title,
    description: description || (skills.length ? skills.join(", ") : ""),
    sourceUrl: githubLink ?? evidenceLinks[0],
    evidenceLinks: evidenceLinks.length > 0 ? evidenceLinks : undefined,
    category,
    enriched: true,
  };
}

/**
 * Extract every distinct work item from an uploaded file via Gemini. Returns an
 * empty array (not an error) when nothing parses, so the caller can fall back to
 * the single-artifact path or manual entry.
 */
export async function extractArtifactsFromFile(
  input: FileExtractionInput,
): Promise<ParsedArtifact[]> {
  if (!isGeminiConfigured()) {
    throw new Error("Extraction is not available (GEMINI_API_KEY not set).");
  }

  const prompt = `Document filename: ${input.filename ?? "upload"}.

Return JSON with exactly this shape:
{
  "projects": [
    {
      "title": concise name of one project or role (max 80 chars),
      "description": one or two sentences on what it is and its impact (max 300 chars),
      "category": one of [${CATEGORIES.join(", ")}] or null,
      "skills": up to 8 concrete tools, technologies, or skills named for this item,
      "evidenceLinks": any URLs for this item (repos, demos, live sites), most relevant first,
      "kind": "resume" | "project" | "document"
    }
  ]
}

One array entry per distinct project or role. Use only facts found in the document.`;

  const out = await geminiGenerateJSON<{ projects?: GeminiArtifact[] }>({
    systemInstruction: MULTI_SYSTEM_INSTRUCTION,
    prompt,
    file: { mimeType: input.mimeType, data: input.data },
    maxOutputTokens: 2048,
    temperature: 0.1,
    thinkingBudget: 0,
  });

  const projects = Array.isArray(out.projects) ? out.projects : [];
  const seen = new Set<string>();
  const artifacts: ParsedArtifact[] = [];
  for (const project of projects) {
    const parsed = toParsedArtifact(project);
    if (!parsed) {
      continue;
    }
    const key = parsed.title.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    artifacts.push(parsed);
    if (artifacts.length >= MAX_CANDIDATES) {
      break;
    }
  }
  return artifacts;
}
