// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROGRAM PARSER — paste a URL, get a canonical ProgramDraft.
// Tries JSON-LD Event first (Lu.ma, Eventbrite, many CMSes emit it),
// then OG metadata, then falls back to Claude (Haiku) to extract
// structured fields from the page text. Honest about provenance.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { createMessage, extractJson, MODELS } from "@/services/anthropicClient";
import type { ProgramCategory, ProgramDraft } from "@/types/program";
import { PROGRAM_CATEGORIES } from "@/types/program";
import { logger } from "@/utils/logger";

const FETCH_TIMEOUT_MS = 9_000;
const MAX_HTML_BYTES = 600_000;
const USER_AGENT = "BuffaloProjectsBot/1.0 (+https://buffaloprojects.com)";

// ── Place detection ────────────────────────────────────────────────

const PLACE_HINTS: Record<string, string> = {
  buffalo: "buffalo",
  "buffalo, ny": "buffalo",
  "buffalo ny": "buffalo",
  ub: "buffalo",
  "university at buffalo": "buffalo",
  "wny ": "buffalo",
  "western new york": "buffalo",
};

function detectPlaceSlug(
  ...texts: (string | undefined | null)[]
): string | undefined {
  const haystack = texts.filter(Boolean).join(" ").toLowerCase();
  for (const [hint, slug] of Object.entries(PLACE_HINTS)) {
    if (haystack.includes(hint)) {
      return slug;
    }
  }
  return undefined;
}

// ── Source detection ────────────────────────────────────────────────

function detectSource(urlObj: URL): string {
  return urlObj.hostname.toLowerCase().replace(/^www\./, "");
}

// ── HTML fetch with size + timeout cap ──────────────────────────────

interface FetchedPage {
  html: string;
  finalUrl: string;
  status: number;
}

async function fetchPage(url: string): Promise<FetchedPage | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,*/*;q=0.8" },
      signal: controller.signal,
      redirect: "follow",
    });
    if (!res.ok) {
      return { html: "", finalUrl: res.url || url, status: res.status };
    }
    const reader = res.body?.getReader();
    if (!reader) {
      const text = await res.text();
      return {
        html: text.slice(0, MAX_HTML_BYTES),
        finalUrl: res.url || url,
        status: res.status,
      };
    }
    let received = 0;
    const decoder = new TextDecoder();
    let html = "";
    while (received < MAX_HTML_BYTES) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      received += value.byteLength;
      html += decoder.decode(value, { stream: true });
    }
    try {
      await reader.cancel();
    } catch {
      // ignore — we already have what we need
    }
    return {
      html: html.slice(0, MAX_HTML_BYTES),
      finalUrl: res.url || url,
      status: res.status,
    };
  } catch (err) {
    logger.warn("programParser.fetch failed", { url, err: String(err) });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ── JSON-LD extraction ──────────────────────────────────────────────

interface JsonLdNode {
  "@type"?: string | string[];
  "@graph"?: JsonLdNode[];
  name?: string;
  headline?: string;
  description?: string;
  url?: string;
  image?: string | { url?: string };
  startDate?: string;
  endDate?: string;
  location?:
    | string
    | {
        name?: string;
        address?: string | { addressLocality?: string; addressRegion?: string };
      };
  organizer?: string | { name?: string };
  keywords?: string | string[];
}

function extractJsonLd(html: string): JsonLdNode[] {
  const out: JsonLdNode[] = [];
  const re =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const raw = (m[1] ?? "").trim();
    if (!raw) {
      continue;
    }
    try {
      const parsed = JSON.parse(raw) as JsonLdNode | JsonLdNode[];
      if (Array.isArray(parsed)) {
        out.push(...parsed);
      } else if (parsed["@graph"]) {
        out.push(...parsed["@graph"]);
      } else {
        out.push(parsed);
      }
    } catch {
      // skip malformed json-ld blocks silently
    }
  }
  return out;
}

function pickEventNode(nodes: JsonLdNode[]): JsonLdNode | null {
  for (const n of nodes) {
    const t = n["@type"];
    if (typeof t === "string" && /event/i.test(t)) {
      return n;
    }
    if (Array.isArray(t) && t.some((x) => /event/i.test(String(x)))) {
      return n;
    }
  }
  return null;
}

function nodeImage(node: JsonLdNode): string | undefined {
  const img = node.image;
  if (!img) {
    return undefined;
  }
  if (typeof img === "string") {
    return img;
  }
  return img.url;
}

function nodeLocation(node: JsonLdNode): string | undefined {
  const loc = node.location;
  if (!loc) {
    return undefined;
  }
  if (typeof loc === "string") {
    return loc;
  }
  if (loc.name) {
    return loc.name;
  }
  const addr = loc.address;
  if (!addr) {
    return undefined;
  }
  if (typeof addr === "string") {
    return addr;
  }
  const parts = [addr.addressLocality, addr.addressRegion].filter(Boolean);
  return parts.join(", ") || undefined;
}

function nodeHost(node: JsonLdNode): string | undefined {
  const o = node.organizer;
  if (!o) {
    return undefined;
  }
  if (typeof o === "string") {
    return o;
  }
  return o.name;
}

function nodeTags(node: JsonLdNode): string[] | undefined {
  const k = node.keywords;
  if (!k) {
    return undefined;
  }
  if (Array.isArray(k)) {
    return k.slice(0, 20);
  }
  return k
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
}

// ── OG / meta extraction ────────────────────────────────────────────

interface OgData {
  title: string;
  description: string;
  imageUrl?: string;
  siteName?: string;
}

function extractOg(html: string, fallbackTitle: string): OgData {
  const og: Record<string, string> = {};
  const twitter: Record<string, string> = {};
  let descMeta = "";
  const metaRegex = /<meta[^>]+>/gi;
  let m: RegExpExecArray | null;
  while ((m = metaRegex.exec(html)) !== null) {
    const tag = m[0];
    const property = /property=["']([^"']+)["']/i.exec(tag)?.[1];
    const name = /name=["']([^"']+)["']/i.exec(tag)?.[1];
    const content = /content=["']([^"']*?)["']/i.exec(tag)?.[1] ?? "";
    if (property?.startsWith("og:")) {
      og[property.slice(3)] = content;
    } else if (name?.startsWith("twitter:")) {
      twitter[name.slice(8)] = content;
    } else if (name === "description") {
      descMeta = descMeta || content;
    }
  }
  const titleMatch = /<title[^>]*>([^<]*)<\/title>/i.exec(html);
  const htmlTitle = titleMatch?.[1]?.trim() ?? "";
  return {
    title: (
      og["title"] ||
      twitter["title"] ||
      htmlTitle ||
      fallbackTitle
    ).trim(),
    description: (
      og["description"] ||
      twitter["description"] ||
      descMeta ||
      ""
    ).trim(),
    imageUrl: og["image"] || twitter["image"] || undefined,
    siteName: og["site_name"] || undefined,
  };
}

// ── Category inference (cheap, deterministic) ───────────────────────

function inferCategory(text: string): ProgramCategory {
  const t = text.toLowerCase();
  if (/hackathon|hack ?night|build ?weekend/.test(t)) {
    return "hackathon";
  }
  if (/internship|intern/.test(t)) {
    return "internship";
  }
  if (/fellowship|fellow program/.test(t)) {
    return "fellowship";
  }
  if (/grant|funding/.test(t)) {
    return "grant";
  }
  if (/residency/.test(t)) {
    return "residency";
  }
  if (/conference|summit/.test(t)) {
    return "conference";
  }
  if (/competition|prize|contest/.test(t)) {
    return "competition";
  }
  if (/cohort|accelerator|program/.test(t)) {
    return "cohort";
  }
  if (/meetup|talk|workshop|mixer|launch|demo|party|event/.test(t)) {
    return "event";
  }
  return "other";
}

// ── Linktree special case (their pages embed structured links) ──────

function extractLinktree(html: string): {
  title?: string;
  description?: string;
  imageUrl?: string;
} {
  // Linktree pages render Next.js __NEXT_DATA__ with the bio + image.
  const re = /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i;
  const m = re.exec(html);
  if (!m) {
    return {};
  }
  try {
    const data = JSON.parse(m[1] ?? "{}") as Record<string, unknown>;
    const props = (data["props"] as Record<string, unknown>) ?? {};
    const pageProps = (props["pageProps"] as Record<string, unknown>) ?? {};
    const acc = (pageProps["account"] as Record<string, unknown>) ?? {};
    const title = acc["pageTitle"];
    const description = acc["description"];
    const imageUrl = acc["profilePictureUrl"];
    return {
      title: typeof title === "string" ? title : undefined,
      description: typeof description === "string" ? description : undefined,
      imageUrl: typeof imageUrl === "string" ? imageUrl : undefined,
    };
  } catch {
    return {};
  }
}

// ── AI fallback (Haiku) ─────────────────────────────────────────────

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 6000);
}

interface AiExtraction {
  title?: string;
  summary?: string;
  host?: string;
  category?: ProgramCategory;
  startAt?: string;
  endAt?: string;
  location?: string;
  tags?: string[];
  confidence?: number;
}

const AI_SYSTEM = `You normalize a webpage about an opportunity (event, hackathon, cohort, internship, fellowship, grant, residency, conference, competition) into a JSON object for Buffalo Projects.

Return STRICT JSON only, no prose, with fields:
{
  "title": string,
  "summary": string (<=280 chars, plain English),
  "host": string | null,
  "category": one of "event"|"hackathon"|"cohort"|"internship"|"fellowship"|"grant"|"residency"|"conference"|"competition"|"other",
  "startAt": ISO 8601 datetime or null,
  "endAt": ISO 8601 datetime or null,
  "location": short string or null,
  "tags": array of <=6 short topical tags,
  "confidence": number 0-1 expressing how clearly this page describes a real opportunity
}

Never invent. If a field is not on the page, return null. summary should be one or two crisp sentences.`;

async function aiExtract(text: string): Promise<AiExtraction | null> {
  try {
    const res = await createMessage({
      model: MODELS.HAIKU,
      systemPrompt: AI_SYSTEM,
      userMessage: `Extract structured fields from this page:\n\n${text}`,
      maxTokens: 600,
      temperature: 0.1,
    });
    const parsed = extractJson<AiExtraction>(res.content);
    return parsed;
  } catch (err) {
    logger.warn("programParser.ai extraction failed", { err: String(err) });
    return null;
  }
}

// ── Public entry ────────────────────────────────────────────────────

export interface ParseProgramResult {
  draft: ProgramDraft;
  /** Pre-edit reasons for client to surface ("low confidence", "no dates", etc). */
  warnings: string[];
}

export async function parseProgramFromUrl(
  rawUrl: string,
): Promise<ParseProgramResult> {
  let urlObj: URL;
  try {
    urlObj = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid URL");
  }
  if (urlObj.protocol !== "http:" && urlObj.protocol !== "https:") {
    throw new Error("Only http(s) URLs are supported");
  }

  const source = detectSource(urlObj);
  const page = await fetchPage(urlObj.href);
  const warnings: string[] = [];

  if (!page || page.status >= 400 || !page.html) {
    warnings.push("Could not fetch the page — saving with link only.");
    return {
      draft: {
        title: urlObj.hostname,
        summary: "",
        url: urlObj.href,
        source,
        category: "other",
        extractedBy: "manual",
      },
      warnings,
    };
  }

  const og = extractOg(page.html, urlObj.hostname);

  // 1) JSON-LD Event — best signal
  const nodes = extractJsonLd(page.html);
  const eventNode = pickEventNode(nodes);
  if (eventNode) {
    const title = (
      eventNode.name ||
      eventNode.headline ||
      og.title ||
      urlObj.hostname
    ).toString();
    const summary = (eventNode.description || og.description || "").toString();
    const location = nodeLocation(eventNode) || undefined;
    const host = nodeHost(eventNode) || og.siteName;
    const placeSlug = detectPlaceSlug(location, title, summary);
    const draft: ProgramDraft = {
      title: title.slice(0, 200),
      summary: summary.slice(0, 2000),
      url: page.finalUrl,
      source,
      host,
      category: inferCategory(`${title} ${summary}`),
      imageUrl: nodeImage(eventNode) || og.imageUrl,
      startAt: eventNode.startDate,
      endAt: eventNode.endDate,
      location,
      placeSlug,
      tags: nodeTags(eventNode),
      extractedBy: "json-ld",
    };
    return { draft, warnings };
  }

  // 2) Linktree — pull bio
  if (source === "linktr.ee") {
    const lt = extractLinktree(page.html);
    const title = (
      lt.title ||
      og.title ||
      urlObj.pathname.replace(/^\//, "") ||
      urlObj.hostname
    ).toString();
    const summary = (lt.description || og.description || "").toString();
    const draft: ProgramDraft = {
      title: title.slice(0, 200),
      summary: summary.slice(0, 2000),
      url: page.finalUrl,
      source,
      host: og.siteName,
      category: inferCategory(`${title} ${summary}`),
      imageUrl: lt.imageUrl || og.imageUrl,
      placeSlug: detectPlaceSlug(title, summary),
      extractedBy: "og",
    };
    if (!summary) {
      warnings.push(
        "Linktree page had no description — add one before publishing.",
      );
    }
    return { draft, warnings };
  }

  // 3) OG only — good enough when title + image + summary present
  if (og.title && og.description.length > 40) {
    const draft: ProgramDraft = {
      title: og.title.slice(0, 200),
      summary: og.description.slice(0, 2000),
      url: page.finalUrl,
      source,
      host: og.siteName,
      category: inferCategory(`${og.title} ${og.description}`),
      imageUrl: og.imageUrl,
      placeSlug: detectPlaceSlug(og.title, og.description, og.siteName),
      extractedBy: "og",
    };
    return { draft, warnings };
  }

  // 4) AI fallback — page is thin or weird
  const text = stripHtmlToText(page.html);
  const ai = text ? await aiExtract(text) : null;
  if (ai && ai.title) {
    const summary = (ai.summary || og.description || "").trim();
    const draft: ProgramDraft = {
      title: ai.title.slice(0, 200),
      summary: summary.slice(0, 2000),
      url: page.finalUrl,
      source,
      host: ai.host || og.siteName,
      category:
        ai.category &&
        (PROGRAM_CATEGORIES as readonly string[]).includes(ai.category)
          ? ai.category
          : inferCategory(`${ai.title} ${summary}`),
      imageUrl: og.imageUrl,
      startAt: ai.startAt ?? undefined,
      endAt: ai.endAt ?? undefined,
      location: ai.location ?? undefined,
      placeSlug: detectPlaceSlug(ai.location, ai.title, summary),
      tags: ai.tags,
      extractedBy: "ai",
      confidence: ai.confidence,
    };
    if ((ai.confidence ?? 1) < 0.6) {
      warnings.push(
        "AI extraction confidence is low — review fields before publishing.",
      );
    }
    if (
      !ai.startAt &&
      (draft.category === "event" || draft.category === "hackathon")
    ) {
      warnings.push(
        "No start date was detected. Add one if this is a dated event.",
      );
    }
    return { draft, warnings };
  }

  // 5) Pure fallback — title only
  warnings.push(
    "Couldn't extract structured details. Add a title and summary before publishing.",
  );
  return {
    draft: {
      title: og.title || urlObj.hostname,
      summary: og.description || "",
      url: page.finalUrl,
      source,
      host: og.siteName,
      category: "other",
      imageUrl: og.imageUrl,
      placeSlug: detectPlaceSlug(og.title, og.description),
      extractedBy: "manual",
    },
    warnings,
  };
}

// ── Source labeling for UI badges ───────────────────────────────────

export function labelForSource(source: string): string {
  const s = source.toLowerCase();
  if (s === "lu.ma") {
    return "Lu.ma";
  }
  if (s === "linktr.ee") {
    return "Linktree";
  }
  if (s.includes("eventbrite")) {
    return "Eventbrite";
  }
  if (s === "partiful.com") {
    return "Partiful";
  }
  if (s === "notion.so" || s.endsWith(".notion.site")) {
    return "Notion";
  }
  if (s === "github.com") {
    return "GitHub";
  }
  if (s === "meetup.com") {
    return "Meetup";
  }
  return s.replace(/^www\./, "");
}

export function _testables() {
  return {
    detectPlaceSlug,
    detectSource,
    inferCategory,
    extractOg,
    extractJsonLd,
    pickEventNode,
    stripHtmlToText,
  };
}
