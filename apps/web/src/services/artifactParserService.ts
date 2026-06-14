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
  | "devpost"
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

// ─── Devpost Project Extraction ──────────────────────────────────────

/** True for a Devpost project page (devpost.com/software/<slug>). */
function isDevpostProjectUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  return host === "devpost.com" && /^\/software\/[^/]+/.test(url.pathname);
}

// Hosts that appear on every Devpost page chrome rather than in a team's own
// "Try it out" links — never evidence of the project itself.
const DEVPOST_LINK_NOISE = new Set([
  "devpost.com",
  "help.devpost.com",
  "info.devpost.com",
  "twitter.com",
  "x.com",
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "youtube.com",
]);

/**
 * Pull the project's own outbound links from a Devpost page: the
 * "Try it out" nav (demo URLs, repos) plus any GitHub repo links in the
 * body. These become evidenceLinks so a hackathon project arrives with
 * its receipts — the deployed URL and the repo — already attached.
 */
function extractDevpostLinks(html: string): string[] {
  const links: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string) => {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      return;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (DEVPOST_LINK_NOISE.has(host) || host.endsWith(".devpost.com")) {
      return;
    }
    const normalized = parsed.toString();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      links.push(normalized);
    }
  };

  // The "Try it out" links live in a nav/ul tagged app-links.
  const appLinksBlock =
    /class="[^"]*app-links[^"]*"[\s\S]*?<\/(?:nav|ul)>/i.exec(html)?.[0];
  if (appLinksBlock) {
    let match: RegExpExecArray | null;
    const hrefRegex = /href="(https?:\/\/[^"]+)"/gi;
    while ((match = hrefRegex.exec(appLinksBlock)) !== null) {
      push(match[1]!);
    }
  }

  // GitHub repo links anywhere on the page (submission write-ups often link
  // the repo in the body instead of the app-links nav).
  let ghMatch: RegExpExecArray | null;
  const ghRegex =
    /href="(https?:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/?"/gi;
  while ((ghMatch = ghRegex.exec(html)) !== null) {
    push(ghMatch[1]!);
  }

  return links.slice(0, 6);
}

/**
 * A Devpost project page is the highest-intent artifact a hackathon builder
 * holds — parse it first-class: OG title/tagline/thumbnail plus the team's
 * own demo + repo links as evidence.
 */
async function parseDevpostProject(rawUrl: string): Promise<ParsedArtifact> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(rawUrl, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
      signal: controller.signal,
      redirect: "follow",
    });
    if (!res.ok) {
      return {
        type: "devpost",
        title: titleFromUrl(rawUrl),
        description: "",
        sourceUrl: rawUrl,
        enriched: false,
      };
    }

    const html = await res.text();
    const og = extractOgFromHtml(html, rawUrl);
    const evidenceLinks = extractDevpostLinks(html);
    const enriched = Boolean(og.title && og.title !== rawUrl);

    return {
      type: "devpost",
      title: enriched ? og.title : titleFromUrl(rawUrl),
      description: og.description,
      imageUrl: og.imageUrl,
      sourceUrl: rawUrl,
      evidenceLinks: evidenceLinks.length > 0 ? evidenceLinks : undefined,
      enriched,
    };
  } catch {
    return {
      type: "devpost",
      title: titleFromUrl(rawUrl),
      description: "",
      sourceUrl: rawUrl,
      enriched: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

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

/** Strip common inline markdown so a heading/sentence reads as clean prose. */
function stripInlineMarkdown(s: string): string {
  return s
    .replace(/`([^`]+)`/g, "$1") // `code`
    .replace(/\*\*([^*]+)\*\*/g, "$1") // **bold**
    .replace(/\*([^*]+)\*/g, "$1") // *italic*
    .replace(/_([^_]+)_/g, "$1") // _italic_
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // [text](url) → text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // ![alt](img) → (drop)
    .replace(/^\s{0,3}#{1,6}\s+/, "") // leading heading hashes
    .replace(/^\s*[-*+]\s+/, "") // leading bullet
    .replace(/\s{2,}/g, " ")
    .trim();
}

const HEADING_RE = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/;

/** First markdown heading (`# Title`), cleaned — README-style input leads with one. */
function firstHeading(input: string): string | null {
  for (const line of input.split(/\r?\n/)) {
    const m = HEADING_RE.exec(line);
    if (m?.[1]) {
      const cleaned = stripInlineMarkdown(m[1]);
      if (cleaned) {
        return cleaned.slice(0, 120);
      }
    }
  }
  return null;
}

/** First real paragraph after any leading headings — the README's opening blurb. */
function firstParagraph(input: string): string {
  const out: string[] = [];
  let started = false;
  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim();
    if (HEADING_RE.test(raw)) {
      if (started) {
        break; // next heading ends the opening paragraph
      }
      continue; // skip headings before content
    }
    if (line === "") {
      if (started) {
        break;
      }
      continue;
    }
    if (/^([-=*_])\1{2,}$/.test(line) || /^\s*!\[/.test(line)) {
      continue; // horizontal rules / badge images
    }
    out.push(stripInlineMarkdown(line));
    started = true;
  }
  return out
    .join(" ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// "Built a campus study-room finder web app for UB — scrapes room
// schedules…" should land as title "Campus study-room finder web app for
// UB" with the full sentence kept as the description — not as a
// paragraph-length title. Strips the leading builder-verb phrase and cuts
// the elaboration at the first dash/comma/semicolon/colon. Returns null
// when neither rule changes anything, so short or unusual pastes keep
// their existing verbatim behavior.
const LEAD_VERB_RE =
  /^(i\s+|we\s+)?(just\s+)?(built|made|created|shipped|launched|developed|designed|wrote|coded)\s+(a|an|the|my|our)\s+/i;
const ELABORATION_RE = /\s+[—–-]\s+|,\s|;\s|:\s/;
const SHORT_TITLE_MAX = 60;

function deriveShortTitle(sentence: string): string | null {
  const base = sentence.trim().replace(/[.!?]+$/, "");
  const leadStripped = base.replace(LEAD_VERB_RE, "");
  const cutAt = leadStripped.search(ELABORATION_RE);
  const core = (
    cutAt === -1 ? leadStripped : leadStripped.slice(0, cutAt)
  ).trim();
  if (!core || (leadStripped === base && cutAt === -1)) {
    return null;
  }
  let title = core;
  if (title.length > SHORT_TITLE_MAX) {
    const cut = title.slice(0, SHORT_TITLE_MAX);
    title = cut.slice(0, cut.lastIndexOf(" ")) || cut;
  }
  return title.charAt(0).toUpperCase() + title.slice(1);
}

function parseText(input: string): ParsedArtifact {
  const trimmed = input.trim();

  // Markdown-aware: a leading `# Heading` becomes the title and the opening
  // paragraph the description — so a dropped README reads cleanly instead of
  // mashing the `#` and first sentence into one title.
  const heading = firstHeading(trimmed);
  if (heading) {
    return {
      type: "text",
      title: heading,
      description: firstParagraph(trimmed).slice(0, 600),
    };
  }

  // No heading: first sentence is the title, the rest the description.
  const flat = stripInlineMarkdown(trimmed);
  const sentenceEnd = flat.search(/[.!?]\s/);
  if (sentenceEnd === -1) {
    if (flat.length > SHORT_TITLE_MAX) {
      const short = deriveShortTitle(flat);
      if (short) {
        return { type: "text", title: short, description: flat };
      }
    }
    return { type: "text", title: flat.slice(0, 120), description: "" };
  }
  const title = flat.slice(0, sentenceEnd + 1).trim();
  const description = flat.slice(sentenceEnd + 1).trim();
  if (title.length > SHORT_TITLE_MAX) {
    const short = deriveShortTitle(title);
    if (short) {
      // The shortened title is no longer a verbatim prefix, so the
      // description keeps the whole text rather than just the remainder.
      return { type: "text", title: short, description: flat };
    }
  }
  return { type: "text", title: title.slice(0, 120), description };
}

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

// ─── Site Body Read (senior "point at a site" path) ──────────────────
// The senior path aims at a personal/company URL and builds the record with
// the company as the trunk. For that we need the page's readable BODY, not just
// OG tags. We fetch the HTML, strip nav/script/style chrome, and
// return the main text (regex-based chrome stripping, matching the OG/Devpost
// parsing idiom already in this file). LinkedIn blocks scraping, so we detect
// it and degrade honestly to a "paste your headline/about" prompt rather than
// hammer it.

const MAX_BODY_TEXT = 8_000;

export interface SiteBodyRead {
  url: string;
  /** Page title (from <title> / og:title) when available. */
  title: string;
  /** OG/meta description when available. */
  description: string;
  /** Readable main-content text, nav/script/style stripped. */
  bodyText: string;
  /** True when LinkedIn was detected — body could not be read; prompt the user. */
  linkedinFallback: boolean;
  /** True when we got real readable body text. */
  enriched: boolean;
}

function isLinkedInUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  return host === "linkedin.com" || host.endsWith(".linkedin.com");
}

/** Collapse whitespace and drop empty lines from extracted body text. */
function normalizeBodyText(text: string): string {
  return text
    .replace(/[\t\f\r ]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n")
    .trim()
    .slice(0, MAX_BODY_TEXT);
}

// Block-level elements whose removal collapses chrome (nav/header/footer/etc.)
// and inline scripts/styles. Regex-based to match the existing OG/Devpost
// parsing idiom in this file — no DOM dependency.
const CHROME_BLOCKS = [
  "script",
  "style",
  "noscript",
  "nav",
  "header",
  "footer",
  "aside",
  "form",
  "svg",
  "template",
  "head",
];

function stripChrome(html: string): string {
  let out = html;
  for (const tag of CHROME_BLOCKS) {
    out = out.replace(
      new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}>`, "gi"),
      " ",
    );
  }
  // Drop HTML comments and any remaining tags, then decode the few common
  // entities so the readable text isn't littered with markup.
  return out
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"');
}

/**
 * Extract readable main text + title/description from an HTML document. Strips
 * non-content chrome (script/style/nav/header/footer/aside/form). Prefers a
 * <main> region when present. Exported for unit testing without a live fetch.
 */
export function extractBodyTextFromHtml(
  html: string,
  fallbackUrl: string,
): { title: string; description: string; bodyText: string } {
  const og = extractOgFromHtml(html, fallbackUrl);

  // Prefer the page's <main> region; fall back to <body>, then the whole doc.
  const mainBlock =
    /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1] ??
    /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(html)?.[1] ??
    html;
  const bodyText = normalizeBodyText(stripChrome(mainBlock));

  return {
    title: og.title === fallbackUrl ? "" : og.title,
    description: og.description,
    bodyText,
  };
}

/**
 * Fetch a personal/company URL and read its readable body. LinkedIn degrades
 * honestly. Never throws — returns a flagged result the caller can act on
 * (the synthesis flow turns the body into another RawItem; the LinkedIn flag
 * prompts the builder to paste their headline/about).
 */
export async function readSiteBody(rawUrl: string): Promise<SiteBodyRead> {
  const parsed = isValidUrl(rawUrl);
  if (!parsed) {
    return {
      url: rawUrl,
      title: "",
      description: "",
      bodyText: "",
      linkedinFallback: false,
      enriched: false,
    };
  }

  if (isLinkedInUrl(parsed)) {
    // LinkedIn blocks scraping (we've already hit its edges). Don't hammer it —
    // degrade to a prompt for the builder to paste their headline/about.
    return {
      url: rawUrl,
      title: "",
      description: "",
      bodyText: "",
      linkedinFallback: true,
      enriched: false,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(rawUrl, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
      signal: controller.signal,
      redirect: "follow",
    });
    if (!res.ok) {
      return {
        url: rawUrl,
        title: "",
        description: "",
        bodyText: "",
        linkedinFallback: false,
        enriched: false,
      };
    }
    const html = await res.text();
    const { title, description, bodyText } = extractBodyTextFromHtml(
      html,
      rawUrl,
    );
    return {
      url: rawUrl,
      title,
      description,
      bodyText,
      linkedinFallback: false,
      enriched: bodyText.length > 0,
    };
  } catch {
    return {
      url: rawUrl,
      title: "",
      description: "",
      bodyText: "",
      linkedinFallback: false,
      enriched: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Turn a successful site-body read into a ParsedArtifact, so the senior path's
 * company page feeds the SAME clustering input as everything else (company site
 * → one trunk cluster). Returns null when the read was empty/LinkedIn-blocked.
 */
export function siteBodyToArtifact(read: SiteBodyRead): ParsedArtifact | null {
  if (!read.enriched) {
    return null;
  }
  const title = (read.title || titleFromUrl(read.url)).slice(0, 120);
  const description = (read.description || read.bodyText).slice(0, 600);
  return {
    type: "url",
    title,
    description,
    sourceUrl: read.url,
    enriched: true,
  };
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
