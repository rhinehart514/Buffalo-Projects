import type { ArtifactType, ParsedArtifact } from "./contract";
import {
  fetchOgTags,
  isDevpostProjectUrl,
  parseDevpostProject,
  parseGitHubPath,
  fetchGitHubRepo,
} from "./providers";
import { parseText, firstHeading } from "./text";
import { titleFromUrl } from "./urlTitle";
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ARTIFACT PARSER SERVICE
// Parses a raw input string (URL, GitHub repo, Notion, social, plain text)
// into a structured artifact descriptor for an authenticated Builder. Every
// remote hop is public-address validated and pinned before connecting.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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
  if (host === "devpost.com" || host.endsWith(".devpost.com")) {
    return "devpost";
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

async function parseTextWithEmbeddedSource(
  input: string,
  source: { raw: string; url: URL },
): Promise<ParsedArtifact> {
  const withoutUrl = input.replace(source.raw, "");

  let artifact: ParsedArtifact;
  if (firstHeading(withoutUrl)) {
    // README/markdown-style — keep line breaks so the heading + opening
    // paragraph survive; flattening would mash the `#` line into the title.
    artifact = parseText(withoutUrl);
  } else {
    const cleaned = withoutUrl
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
    artifact = parseText(cleaned || input);
  }
  const type = detectType(source.url);

  // Embedded GitHub link → enrich with the real repo metadata (stars, topics,
  // language), keeping the surrounding prose as title/description when present.
  if (type === "github") {
    const repoPath = parseGitHubPath(source.url);
    if (repoPath) {
      const { og, meta } = await fetchGitHubRepo(repoPath.owner, repoPath.repo);
      return {
        ...artifact,
        type: "github",
        title: artifact.title || og.title,
        description: artifact.description || og.description,
        sourceUrl: `https://github.com/${repoPath.owner}/${repoPath.repo}`,
        metadata: meta,
      };
    }
  }

  // Embedded Devpost project link → enrich with the page's tagline and the
  // team's demo/repo links, keeping any surrounding prose as the title.
  if (type === "devpost" && isDevpostProjectUrl(source.url)) {
    const devpost = await parseDevpostProject(source.raw);
    return {
      ...devpost,
      title: artifact.title || devpost.title,
      description: artifact.description || devpost.description,
    };
  }

  return {
    ...artifact,
    type,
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

  // Devpost project page → deep parse: tagline + the team's demo/repo links.
  // Other Devpost URLs (event galleries, profiles) fall through to OG scrape.
  if (type === "devpost" && isDevpostProjectUrl(parsed)) {
    return parseDevpostProject(trimmed);
  }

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
