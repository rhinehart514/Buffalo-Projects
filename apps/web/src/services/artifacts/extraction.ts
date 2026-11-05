// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ARTIFACT EXTRACTION SERVICE
// Gemini-backed extraction of an uploaded document (résumé, project doc,
// README, screenshot) into one structured work source. Distinct from
// artifactParserService, which is pure fetch/heuristic on text + URLs.
// Faithful by instruction: never invents projects, metrics, or links.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { projectCategorySchema } from "@buffalo/schema";
import { z } from "zod";

import { geminiGenerateJSON, isGeminiConfigured } from "../geminiClient";

import type { ParsedArtifact } from "./contract";

const CATEGORIES = projectCategorySchema.options;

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

const SYSTEM_INSTRUCTION = `You extract a builder's work from an uploaded document — often a résumé, a project write-up, a README, or a screenshot — into ONE structured work source for Buffalo Projects.

Rules:
- Be strictly faithful to the document. Never invent projects, employers, metrics, dates, or links that are not present.
- Choose the single most significant or most recent project/role as the primary work source.
- Prefer the builder's own words for the description; keep it concrete.
- If a field is not present in the document, return "" or [] or null. Do not guess.`;

const geminiArtifactSchema = z.object({
  title: z.string().nullish(),
  description: z.string().nullish(),
  category: z.string().nullable().optional(),
  skills: z.array(z.unknown()).nullish(),
  evidenceLinks: z.array(z.unknown()).nullish(),
  kind: z.enum(["resume", "project", "document"]).optional(),
});
type GeminiArtifact = z.infer<typeof geminiArtifactSchema>;

export interface FileExtractionInput {
  /** base64-encoded file bytes, no `data:` prefix. */
  data: string;
  mimeType: string;
  filename?: string;
}

/**
 * Extract a single ParsedArtifact from an uploaded file via Gemini.
 * Throws if Gemini is not configured or the call fails; the caller owns the
 * visible error and any manual fallback.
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

  const out = await geminiGenerateJSON(
    {
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt,
      file: { mimeType: input.mimeType, data: input.data },
      maxOutputTokens: 800,
      temperature: 0.1,
      // Deterministic extraction — disable thinking so the full token budget
      // goes to the JSON, not hidden reasoning (which otherwise truncates it).
      thinkingBudget: 0,
    },
    geminiArtifactSchema,
  );

  const normalized = normalizeArtifact(out);
  return {
    type: "text",
    title:
      normalized.title ||
      (input.filename ?? "Uploaded work").replace(/\.[a-z0-9]+$/i, ""),
    description: normalized.description,
    sourceUrl: normalized.evidenceLinks?.[0],
    evidenceLinks: normalized.evidenceLinks,
    category: normalized.category,
    enriched: Boolean(normalized.title),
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

function normalizeArtifact(out: GeminiArtifact) {
  const title = (out.title ?? "").trim().slice(0, 120);
  const description = (out.description ?? "").trim().slice(0, 400);
  const evidenceLinks = (out.evidenceLinks ?? [])
    .filter(
      (url): url is string =>
        typeof url === "string" && /^https?:\/\//i.test(url),
    )
    .slice(0, 6);
  const skills = (out.skills ?? [])
    .filter(
      (skill): skill is string =>
        typeof skill === "string" && skill.trim().length > 0,
    )
    .map((skill) => skill.trim())
    .slice(0, 8);
  const category = projectCategorySchema.safeParse(out.category);
  return {
    title,
    // ParsedArtifact has no skills field; retain the existing prose fallback.
    description: description || skills.join(", "),
    evidenceLinks: evidenceLinks.length ? evidenceLinks : undefined,
    category: category.success ? category.data : undefined,
  };
}

function toParsedArtifact(out: GeminiArtifact): ParsedArtifact | null {
  const normalized = normalizeArtifact(out);
  if (!normalized.title) {
    return null;
  }
  const githubLink = normalized.evidenceLinks?.find(looksLikeGitHub);
  return {
    ...normalized,
    type: githubLink ? "github" : "text",
    sourceUrl: githubLink ?? normalized.evidenceLinks?.[0],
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

  const out = await geminiGenerateJSON(
    {
      systemInstruction: MULTI_SYSTEM_INSTRUCTION,
      prompt,
      file: { mimeType: input.mimeType, data: input.data },
      maxOutputTokens: 2048,
      temperature: 0.1,
      thinkingBudget: 0,
    },
    z.object({ projects: z.array(geminiArtifactSchema).optional() }),
  );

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
