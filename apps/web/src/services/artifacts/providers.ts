import { z } from "zod";


import type { ParsedArtifact, GitHubMetadata } from "./contract";
import { titleFromUrl } from "./urlTitle";

import { fetchPublic } from "@/lib/http/publicFetch";
import { readRemoteResponseText, readRemoteJson } from "@/lib/http/responseBody";

const FETCH_TIMEOUT_MS = 8_000;
const USER_AGENT = "BuffaloProjectsBot/1.0 (+https://buffaloprojects.com)";
const MAX_ARTIFACT_RESPONSE_BYTES = 1_000_000;
const githubRepoSchema = z.object({
  name: z.string(),
  description: z.string().nullish(),
  stargazers_count: z.number(),
  forks_count: z.number(),
  language: z.string().nullish(),
  topics: z.array(z.string()).optional(),
  default_branch: z.string(),
  private: z.boolean(),
  pushed_at: z.string().nullish(),
  owner: z.object({ login: z.string() }),
});

interface OgData {
  title: string;
  description: string;
  imageUrl?: string;
}

export async function fetchOgTags(url: string): Promise<OgData> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetchPublic(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html",
      },
      signal: controller.signal,
    });

    if (!res || !res.ok) {
      return { title: url, description: "" };
    }

    const html = await readRemoteResponseText(res, MAX_ARTIFACT_RESPONSE_BYTES);
    if (html === null) {
      return { title: url, description: "" };
    }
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
export function isDevpostProjectUrl(url: URL): boolean {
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
export async function parseDevpostProject(
  rawUrl: string,
): Promise<ParsedArtifact> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetchPublic(rawUrl, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
      signal: controller.signal,
    });
    if (!res || !res.ok) {
      return {
        type: "devpost",
        title: titleFromUrl(rawUrl),
        description: "",
        sourceUrl: rawUrl,
        enriched: false,
      };
    }

    const html = await readRemoteResponseText(res, MAX_ARTIFACT_RESPONSE_BYTES);
    if (html === null) {
      return {
        type: "devpost",
        title: titleFromUrl(rawUrl),
        description: "",
        sourceUrl: rawUrl,
        enriched: false,
      };
    }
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

export function parseGitHubPath(
  url: URL,
): { owner: string; repo: string } | null {
  const parts = url.pathname.replace(/^\//, "").split("/").filter(Boolean);
  const owner = parts[0];
  const repo = parts[1];
  if (!owner || !repo) {
    return null;
  }
  return { owner, repo };
}

export async function fetchGitHubRepo(
  owner: string,
  repo: string,
): Promise<{ og: OgData; meta: GitHubMetadata }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const headers = new Headers({
      Accept: "application/vnd.github+json",
      "User-Agent": USER_AGENT,
      "X-GitHub-Api-Version": "2022-11-28",
    });

    // Use a token if available (higher rate limit), but don't require it
    const ghToken =
      process.env["GITHUB_CLIENT_SECRET"] || process.env["GITHUB_TOKEN"];
    if (ghToken) {
      headers.set("Authorization", `Bearer ${ghToken}`);
    }

    const res = await fetchPublic(
      `https://api.github.com/repos/${owner}/${repo}`,
      {
        headers,
        signal: controller.signal,
      },
    );

    if (!res || !res.ok) {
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

    const result = await readRemoteJson(
      res,
      githubRepoSchema,
      MAX_ARTIFACT_RESPONSE_BYTES,
    );
    const data = result.ok ? result.value : null;
    if (!data) {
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
