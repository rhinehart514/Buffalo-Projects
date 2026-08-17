import type { ArtifactType } from "@/services/artifactParserService";
import type { RawItem } from "@/types/synthesis";

const MAX_TOTAL_INPUT_CHARS = 64_000;
const MAX_ID_CHARS = 128;
const MAX_TYPE_CHARS = 64;
const MAX_TITLE_CHARS = 500;
const MAX_DESCRIPTION_CHARS = 4_000;
const MAX_URL_CHARS = 2_048;
const MAX_CATEGORY_CHARS = 128;
const MAX_EVIDENCE_LINKS = 20;

const ARTIFACT_TYPES = new Set<ArtifactType>([
  "github",
  "devpost",
  "notion",
  "social",
  "url",
  "text",
  "image",
]);

type ItemValidation =
  | { ok: true; items: RawItem[] }
  | { ok: false; error: string };

export function validateSynthesisItems(rawItems: unknown[]): ItemValidation {
  if (JSON.stringify(rawItems).length > MAX_TOTAL_INPUT_CHARS) {
    return { ok: false, error: "Synthesis input is too large" };
  }

  const items: RawItem[] = [];
  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") {
      return { ok: false, error: "Each item must be an object" };
    }
    const item = raw as Record<string, unknown>;
    const id = item["id"];
    const type = item["type"];
    const title = item["title"];
    const description = item["description"];
    const sourceUrl = item["sourceUrl"];
    const evidenceLinks = item["evidenceLinks"];
    const category = item["category"];

    if (typeof id !== "string" || !id || id.length > MAX_ID_CHARS) {
      return { ok: false, error: "Each item needs a valid id" };
    }
    if (
      typeof type !== "string" ||
      !type ||
      type.length > MAX_TYPE_CHARS ||
      !ARTIFACT_TYPES.has(type as ArtifactType)
    ) {
      return { ok: false, error: "Each item needs a valid type" };
    }
    if (typeof title !== "string" || !title) {
      return { ok: false, error: "Each item needs a title" };
    }
    if (title.length > MAX_TITLE_CHARS) {
      return {
        ok: false,
        error: `Each item title must be ${MAX_TITLE_CHARS} characters or fewer`,
      };
    }
    if (
      description !== undefined &&
      (typeof description !== "string" ||
        description.length > MAX_DESCRIPTION_CHARS)
    ) {
      return {
        ok: false,
        error: `Each item description must be ${MAX_DESCRIPTION_CHARS} characters or fewer`,
      };
    }
    if (
      sourceUrl !== undefined &&
      (typeof sourceUrl !== "string" || sourceUrl.length > MAX_URL_CHARS)
    ) {
      return { ok: false, error: "Each item source URL is too long" };
    }
    if (
      evidenceLinks !== undefined &&
      (!Array.isArray(evidenceLinks) ||
        evidenceLinks.length > MAX_EVIDENCE_LINKS ||
        evidenceLinks.some(
          (link) => typeof link !== "string" || link.length > MAX_URL_CHARS,
        ))
    ) {
      return { ok: false, error: "Each item has invalid evidence links" };
    }
    if (
      category !== undefined &&
      (typeof category !== "string" || category.length > MAX_CATEGORY_CHARS)
    ) {
      return { ok: false, error: "Each item has an invalid category" };
    }

    items.push({
      id,
      type: type as ArtifactType,
      title,
      description: typeof description === "string" ? description : "",
      ...(typeof sourceUrl === "string" ? { sourceUrl } : {}),
      ...(Array.isArray(evidenceLinks)
        ? { evidenceLinks: evidenceLinks as string[] }
        : {}),
      ...(typeof category === "string"
        ? { category: category as RawItem["category"] }
        : {}),
    });
  }

  return { ok: true, items };
}
