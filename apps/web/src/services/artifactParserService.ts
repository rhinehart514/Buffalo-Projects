// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ARTIFACT PARSER SERVICE
// Parses a raw input string (URL, GitHub repo, Notion, social, plain text)
// into a structured artifact descriptor. No auth required — public fetch only.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { ProjectCategory } from "@/types/domain";

const FETCH_TIMEOUT_MS = 8_000;
const USER_AGENT = "BuffaloProjectsBot/1.0 (+https://buffaloprojects.com)";

// ─── Types ───────────────────────────────────────────────────────────

export type ArtifactType =
  | "github"
  | "notion"
  | "social"
  | "url"
  | "text"
  | "image";

export interface GitHubMetadata {
  owner: string;
  repo: string;
  stars: number;
  forks: number;
  language: string | null;
  topics: string[];
  defaultBranch: string;
  isPrivate: boolean;
  pushedAt: string | null;
}

export interface ParsedArtifact {
  type: ArtifactType;
  title: string;
  description: string;
  imageUrl?: string;
  sourceUrl?: string;
  metadata?: GitHubMetadata;
  category?: ProjectCategory;
  coverImageUrl?: string;
  evidenceLinks?: string[];
  /**
   * False when we couldn't read a real title/description from the link and fell
   * back to a URL-derived label. Consumers should nudge the builder to fill in
   * a name instead of silently accepting it. Undefined = treat as enriched.
   */
  enriched?: boolean;
}

export interface ImageArtifactInput {
  imageUrl: string;
  caption: string;
  category?: ProjectCategory;
}

// ─── Type Detection ──────────────────────────────────────────────────

function isValidUrl(input: string): URL | null {
  try {
    const trimmed = input.trim();
    // Reject mixed paste — "<url> — <prose>" inputs. `new URL()` silently
    // percent-encodes whitespace, which would produce a gibberish title.
    // Force those inputs down the embedded-source path instead.
    if (/\s/.test(trimmed)) {
      return null;
    }
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      return null;
    }
    return new URL(trimmed);
  } catch {
    return null;
  }
}

function extractFirstUrl(input: string): { raw: string; url: URL } | null {
  const match = /https?:\/\/[^\s<>"']+/i.exec(input);
  if (!match) {
    return null;
  }

  const raw = match[0].replace(/[),.;!?]+$/g, "");
  try {
    return { raw, url: new URL(raw) };
  } catch {
    return null;
  }
}

function detectType(url: URL): ArtifactType {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");

  if (host === "github.com") {
    return "github";
  }
  if (
    host === "notion.so" ||
    host === "notion.site" ||
    host.endsWith(".notion.site")
  ) {
    return "notion";
  }
  if (
    host === "twitter.com" ||
    host === "x.com" ||
    host === "linkedin.com" ||
    host.endsWith(".linkedin.com") ||
    host === "instagram.com"
  ) {
    return "social";
  }
  return "url";
}

// ─── OG Tag Extraction ───────────────────────────────────────────────

interface OgData {
  title: string;
  description: string;
  imageUrl?: string;
}

async function fetchOgTags(url: string): Promise<OgData> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html",
      },
      signal: controller.signal,
      redirect: "follow",
    });

    if (!res.ok) {
      return { title: url, description: "" };
    }

    const html = await res.text();
    return extractOgFromHtml(html, url);
  } catch {
    return { title: url, description: "" };
  } finally {
    clearTimeout(timer);
  }
}

function extractOgFromHtml(html: string, fallbackUrl: string): OgData {
  const metaRegex = /<meta[^>]+>/gi;
  const titleRegex = /<title[^>]*>([^<]*)<\/title>/i;

  const og: Record<string, string> = {};
  const twitter: Record<string, string> = {};

  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const tag = match[0];
    const property = /property=["']([^"']+)["']/i.exec(tag)?.[1];
    const name = /name=["']([^"']+)["']/i.exec(tag)?.[1];
    const content = /content=["']([^"']*?)["']/i.exec(tag)?.[1] ?? "";

    if (property?.startsWith("og:")) {
      og[property.slice(3)] = content;
    } else if (name?.startsWith("twitter:")) {
      twitter[name.slice(8)] = content;
    } else if (name === "description") {
      og["description"] ??= content;
    }
  }

  const titleMatch = titleRegex.exec(html);
  const htmlTitle = titleMatch?.[1]?.trim() ?? "";

  const title = og["title"] || twitter["title"] || htmlTitle || fallbackUrl;
  const description = og["description"] || twitter["description"] || "";
  const imageUrl = og["image"] || twitter["image"] || undefined;

  return { title: title.trim(), description: description.trim(), imageUrl };
}

// ─── GitHub Parser ───────────────────────────────────────────────────

function parseGitHubPath(url: URL): { owner: string; repo: string } | null {
  const parts = url.pathname.replace(/^\//, "").split("/").filter(Boolean);
  const owner = parts[0];
  const repo = parts[1];
  if (!owner || !repo) {
    return null;
  }
  return { owner, repo };
}

async function fetchGitHubRepo(
  owner: string,
  repo: string,
): Promise<{ og: OgData; meta: GitHubMetadata }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": USER_AGENT,
      "X-GitHub-Api-Version": "2022-11-28",
    };

    // Use a token if available (higher rate limit), but don't require it
    const ghToken =
      process.env["GITHUB_CLIENT_SECRET"] || process.env["GITHUB_TOKEN"];
    if (ghToken) {
      headers["Authorization"] = `Bearer ${ghToken}`;
    }

    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      // Fall back to OG scrape
      const og = await fetchOgTags(`https://github.com/${owner}/${repo}`);
      const meta: GitHubMetadata = {
        owner,
        repo,
        stars: 0,
        forks: 0,
        language: null,
        topics: [],
        defaultBranch: "main",
        isPrivate: false,
        pushedAt: null,
      };
      return { og, meta };
    }

    const data = (await res.json()) as {
      name: string;
      description: string | null | undefined;
      stargazers_count: number;
      forks_count: number;
      language: string | null | undefined;
      topics?: string[];
      default_branch: string;
      private: boolean;
      pushed_at: string | null | undefined;
      owner: { login: string };
      html_url: string;
    };

    const og: OgData = {
      title: `${data.owner.login}/${data.name}`,
      description: data.description ?? "",
    };

    const meta: GitHubMetadata = {
      owner: data.owner.login,
      repo: data.name,
      stars: data.stargazers_count,
      forks: data.forks_count,
      language: data.language ?? null,
      topics: data.topics ?? [],
      defaultBranch: data.default_branch,
      isPrivate: data.private,
      pushedAt: data.pushed_at ?? null,
    };

    return { og, meta };
  } finally {
    clearTimeout(timer);
  }
}

// ─── Plain Text Parser ───────────────────────────────────────────────

function parseText(input: string): ParsedArtifact {
  const trimmed = input.trim();
  // First sentence is title; the rest is description
  const sentenceEnd = trimmed.search(/[.!?]\s/);
  if (sentenceEnd === -1) {
    return { type: "text", title: trimmed.slice(0, 120), description: "" };
  }
  const title = trimmed.slice(0, sentenceEnd + 1).trim();
  const description = trimmed.slice(sentenceEnd + 1).trim();
  return { type: "text", title: title.slice(0, 120), description };
}

function parseTextWithEmbeddedSource(
  input: string,
  source: { raw: string; url: URL },
): ParsedArtifact {
  const cleaned = input
    .replace(source.raw, "")
    .replace(/\s+(at|from|via|on)\s*([,.!?])/gi, "$2")
    .replace(/[:;]\s*([,.!?])/g, "$1")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim()
    // After removing the URL, strip leftover connective punctuation at the
    // boundary — em/en-dashes, hyphens, colons, commas — so titles don't
    // start or end with stranded "— prose" / "prose —".
    .replace(/^[\s‐-―\-:,;|]+/, "")
    .replace(/[\s‐-―\-:,;|]+$/, "")
    .trim();
  const artifact = parseText(cleaned || input);

  return {
    ...artifact,
    type: detectType(source.url),
    sourceUrl: source.raw,
  };
}

// ─── Main Entry Point ────────────────────────────────────────────────

export async function parseArtifact(input: string): Promise<ParsedArtifact> {
  const trimmed = input.trim();
  const parsed = isValidUrl(trimmed);

  if (!parsed) {
    const embeddedSource = extractFirstUrl(trimmed);
    if (embeddedSource) {
      return parseTextWithEmbeddedSource(trimmed, embeddedSource);
    }
    return parseText(trimmed);
  }

  const type = detectType(parsed);

  if (type === "github") {
    const repoPath = parseGitHubPath(parsed);
    if (!repoPath) {
      // Just a github.com link without owner/repo
      const og = await fetchOgTags(trimmed);
      const enriched = Boolean(og.title && og.title !== trimmed);
      return {
        type: "github",
        ...og,
        title: enriched ? og.title : titleFromUrl(trimmed),
        sourceUrl: trimmed,
        enriched,
      };
    }

    const { owner, repo } = repoPath;
    const { og, meta } = await fetchGitHubRepo(owner, repo);
    return {
      type: "github",
      title: og.title,
      description: og.description,
      imageUrl: og.imageUrl,
      sourceUrl: `https://github.com/${owner}/${repo}`,
      metadata: meta,
    };
  }

  // notion, social, url — all use OG scrape
  const og = await fetchOgTags(trimmed);
  const enriched = Boolean(og.title && og.title !== trimmed);
  return {
    type,
    title: enriched ? og.title : titleFromUrl(trimmed),
    description: og.description,
    imageUrl: og.imageUrl,
    sourceUrl: trimmed,
    enriched,
  };
}

/**
 * Human-ish label from a URL when no real title could be scraped — e.g.
 * "my short film (vimeo.com)" instead of the raw URL. Keeps the long tail
 * (Vimeo/arXiv/news) from landing as a URL-named project.
 */
function titleFromUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, "");
    const seg = u.pathname.split("/").filter(Boolean).pop();
    if (seg) {
      const words = decodeURIComponent(seg)
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[-_]+/g, " ")
        .trim();
      if (words) {
        return `${words} (${host})`;
      }
    }
    return host;
  } catch {
    return rawUrl;
  }
}

// ─── Image Artifact ──────────────────────────────────────────────────
// Pure pass-through: caption + category + uploaded image URL → ParsedArtifact.
// No LLM calls. LLM enrichment (caption polish, category auto-suggest from
// vision) can slot in later without changing call sites.

export async function parseImageArtifact(
  input: ImageArtifactInput,
): Promise<ParsedArtifact> {
  const caption = input.caption.trim();
  const title = caption.slice(0, 80).trim();

  return Promise.resolve({
    type: "image",
    title,
    description: "",
    category: input.category,
    coverImageUrl: input.imageUrl,
    imageUrl: input.imageUrl,
    sourceUrl: input.imageUrl,
    evidenceLinks: [input.imageUrl],
  });
}
