// Import every project a builder works on from one GitHub authorization.
//
// One token in, a portfolio out: each repository pushed recently becomes a
// project with its live URL, deploy health, activity, how much of the work
// agents co-authored, the teammates on it, and the stage the evidence
// supports. Nothing here asks the builder to type anything.
//
// Read-only. Uses only GET endpoints a read-only GitHub App installation or a
// `repo`-read token can call. The token never leaves this module's requests.

import { z } from "zod";

export type ImportStage = "quiet" | "building" | "live";
export type DeployMark = "s" | "f" | "p" | "i";

export function deployMark(state: string | undefined): DeployMark {
  if (!state) {
    return "p";
  }
  if (/success/.test(state)) {
    return "s";
  }
  if (/failure|error/.test(state)) {
    return "f";
  }
  if (/inactive/.test(state)) {
    return "i";
  }
  return "p";
}

const commitSchema = z.object({
  sha: z.string(),
  message: z.string(),
  at: z.string(),
  author: z.string().nullable(),
});

/** The same record, parsed from outside (a snapshot pushed from someone's machine). */
export const importedProjectSchema = z.object({
  fullName: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  name: z.string().max(120),
  owner: z.string().max(60),
  ownerIsOrg: z.boolean(),
  private: z.boolean(),
  description: z.string().max(500).nullable(),
  topics: z.array(z.string().max(60)).max(30),
  languages: z.array(z.string().max(40)).max(10),
  liveUrl: z.string().url().max(500).nullable(),
  liveUrlSource: z.enum(["homepage", "deployment", "pages"]).nullable(),
  liveStatus: z.number().int().nullable(),
  lastDeploy: z
    .object({ environment: z.string(), state: z.string(), at: z.string() })
    .nullable(),
  deployHistory: z
    .array(z.enum(["s", "f", "p", "i"]))
    .max(12)
    .default([]),
  iconUrl: z.string().max(500).nullable().default(null),
  /** The picture the project's own page offers for itself (its og:image). */
  pictureUrl: z.string().max(800).nullable().default(null),
  lastCommit: commitSchema.nullable().default(null),
  pushedAt: z.string(),
  commits30d: z.number().int().min(0),
  commitsCapped: z.boolean(),
  agentCommits30d: z.number().int().min(0),
  activeDays30d: z.number().int().min(0),
  commitsByDay: z.array(z.number().int().min(0)).max(30).default([]),
  people: z.array(z.string().max(60)).max(100),
  agents: z.array(z.string().max(40)).max(20),
  stage: z.enum(["quiet", "building", "live"]),
  findings: z.array(z.string().max(300)).max(20),
});
export type ImportedProject = Omit<
  z.output<typeof importedProjectSchema>,
  "commitsByDay" | "pictureUrl"
> & { commitsByDay?: number[]; pictureUrl?: string | null };

/** 30 daily counts ending today (UTC), oldest first. */
export function commitsByDay(
  perDay: ReadonlyMap<string, number>,
  now: Date,
): number[] {
  return Array.from({ length: 30 }, (_, index) => {
    const day = new Date(now.getTime() - (29 - index) * 86_400_000)
      .toISOString()
      .slice(0, 10);
    return perDay.get(day) ?? 0;
  });
}

export interface GitHubImportOptions {
  token: string;
  /** Only repositories pushed within this many days. */
  sinceDays?: number;
  maxRepos?: number;
  fetchImpl?: typeof fetch | undefined;
  now?: Date;
}

interface RepoSummary {
  full_name: string;
  name: string;
  owner: { login: string; type: string };
  private: boolean;
  fork: boolean;
  archived: boolean;
  description: string | null;
  homepage: string | null;
  has_pages: boolean;
  topics?: string[];
  pushed_at: string;
}

interface CommitSummary {
  sha?: string;
  commit: { message: string; author: { date: string } | null };
  author: { login: string; type: string } | null;
}

const AGENT_TRAILER_RE =
  /(co-authored-by:\s*(claude|codex|cursor|copilot|devin|aider|openai|gemini)\b|generated with \[?(claude|codex|cursor))/i;
const AGENT_LOGIN_RE =
  /^(claude|codex|cursor|copilot|devin|openai|gemini)(\[bot\]|-agent|-bot)?$/i;
const BOT_LOGIN_RE =
  /\[bot\]$|^(dependabot|renovate|vercel|github-actions|netlify)/i;

export function agentNameFromMessage(message: string): string | null {
  const match = message.match(AGENT_TRAILER_RE);
  const name = (match?.[2] ?? match?.[3])?.toLowerCase();
  return name ? name[0]!.toUpperCase() + name.slice(1) : null;
}

export function inferStage(
  project: Pick<ImportedProject, "liveStatus" | "commits30d">,
): ImportStage {
  if (project.liveStatus !== null && project.liveStatus < 400) {
    return "live";
  }
  if (project.commits30d > 0) {
    return "building";
  }
  return "quiet";
}

export function findingsFor(
  project: Omit<ImportedProject, "findings" | "stage">,
): string[] {
  const findings: string[] = [];
  if (project.lastDeploy && /failure|error/.test(project.lastDeploy.state)) {
    findings.push(
      `Last ${project.lastDeploy.environment} deploy failed (${project.lastDeploy.at.slice(0, 10)})`,
    );
  }
  if (
    project.liveUrl &&
    (project.liveStatus === null || project.liveStatus >= 400)
  ) {
    findings.push(
      `${project.liveUrl} ${project.liveStatus === null ? "didn't answer" : `returns ${project.liveStatus}`}`,
    );
  }
  if (!project.liveUrl && project.commits30d > 0) {
    findings.push("No public URL yet");
  }
  if (!project.description) {
    findings.push("No description");
  }
  return findings;
}

/** The page's declared icon, preferring the largest; falls back to /favicon.ico. */
/**
 * The picture a page names for itself: its `og:image`, else `twitter:image`.
 * Only an https address is kept, so it can be shown from our own origin.
 */
export function pictureFromHtml(html: string, pageUrl: string): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (
      !/(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["']/i.test(
        tag,
      )
    ) {
      continue;
    }
    const content = /content=["']([^"']+)["']/i.exec(tag)?.[1];
    if (!content || content.startsWith("data:")) {
      continue;
    }
    try {
      const url = new URL(content.replace(/&amp;/g, "&"), pageUrl);
      if (url.protocol === "https:" && url.href.length <= 800) {
        return url.href;
      }
    } catch {
      continue;
    }
  }
  return null;
}

export function iconFromHtml(html: string, pageUrl: string): string | null {
  let best: { href: string; size: number } | null = null;
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    if (!/rel=["'][^"']*\b(icon|apple-touch-icon)\b/i.test(tag)) {
      continue;
    }
    const href = /href=["']([^"']+)["']/i.exec(tag)?.[1];
    if (!href || href.startsWith("data:")) {
      continue;
    }
    const size = Number(
      /sizes=["'](\d+)/i.exec(tag)?.[1] ??
        (/apple-touch-icon/i.test(tag) ? 180 : 32),
    );
    if (!best || size > best.size) {
      best = { href, size };
    }
  }
  try {
    return new URL(best?.href ?? "/favicon.ico", pageUrl).toString();
  } catch {
    return null;
  }
}

function cleanUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }
  const url = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
  return /github\.com/.test(url) ? null : url;
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await fn(items[index]!);
      }
    }),
  );
  return results;
}

export class GitHubImportUnavailable extends Error {}

export async function importGitHubProjects(
  options: GitHubImportOptions,
): Promise<ImportedProject[]> {
  const fetcher = options.fetchImpl ?? fetch;
  const now = options.now ?? new Date();
  const sinceDays = options.sinceDays ?? 90;
  const since30 = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const cutoff = now.getTime() - sinceDays * 86_400_000;

  async function gh<T>(path: string): Promise<T | null> {
    const response = await fetcher(`https://api.github.com${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${options.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      if (path.startsWith("/user/repos?")) {
        throw new GitHubImportUnavailable("GitHub repository listing failed");
      }
      return null;
    }
    // SAFETY: T names the documented shape of this GitHub REST endpoint; every
    // caller reads its fields with optional chaining and defaults, so a
    // missing or renamed field degrades to "no data" instead of throwing.
    return (await response.json()) as T;
  }

  const repos: RepoSummary[] = [];
  for (let page = 1; page <= 5; page += 1) {
    const batch = await gh<RepoSummary[]>(
      `/user/repos?sort=pushed&per_page=100&page=${page}&affiliation=owner,collaborator,organization_member`,
    );
    if (!batch?.length) {
      break;
    }
    repos.push(...batch);
    if (Date.parse(batch[batch.length - 1]!.pushed_at) < cutoff) {
      break;
    }
  }

  const recent = repos
    .filter(
      (repo) =>
        !repo.fork && !repo.archived && Date.parse(repo.pushed_at) >= cutoff,
    )
    .slice(0, options.maxRepos ?? 60);

  return mapLimit(recent, 6, async (repo) => {
    const path = `/repos/${repo.full_name}`;
    const [languages, commits, deployments] = await Promise.all([
      gh<Record<string, number>>(`${path}/languages`),
      gh<CommitSummary[]>(`${path}/commits?since=${since30}&per_page=100`),
      gh<{ id: number; environment: string; created_at: string }[]>(
        `${path}/deployments?per_page=40`,
      ),
    ]);

    // One status call per production deploy: the newest gives health, the
    // run of them gives the strip, and an older success carries the stable
    // production address when the latest status has none.
    const productionDeploys = (deployments ?? [])
      .filter((d) => /prod/i.test(d.environment))
      .slice(0, 12);
    const statuses = await mapLimit(productionDeploys, 4, (deployment) =>
      gh<{ state: string; environment_url?: string }[]>(
        `${path}/deployments/${deployment.id}/statuses?per_page=1`,
      ).then((list) => list?.[0] ?? null),
    );
    const production = productionDeploys[0] ?? null;
    const status = statuses[0] ?? null;
    let deployUrl: string | null = null;
    for (const entry of statuses) {
      deployUrl = cleanUrl(entry?.environment_url);
      if (deployUrl) {
        break;
      }
    }
    const deployHistory = statuses.map((entry) => deployMark(entry?.state));

    const homepage = cleanUrl(repo.homepage);
    const pages = repo.has_pages
      ? `https://${repo.owner.login.toLowerCase()}.github.io/${repo.name}`
      : null;
    const liveUrl = homepage ?? deployUrl ?? pages;
    const liveUrlSource = homepage
      ? "homepage"
      : deployUrl
        ? "deployment"
        : pages
          ? "pages"
          : null;

    let liveStatus: number | null = null;
    let iconUrl: string | null = null;
    let pictureUrl: string | null = null;
    if (liveUrl) {
      const page = await fetcher(liveUrl, {
        redirect: "follow",
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null);
      liveStatus = page?.status ?? null;
      if (page?.ok) {
        const html = (await page.text().catch(() => "")).slice(0, 200_000);
        iconUrl = iconFromHtml(html, page.url || liveUrl);
        pictureUrl = pictureFromHtml(html, page.url || liveUrl);
      }
    }

    const list = commits ?? [];
    const people = new Set<string>();
    const agents = new Set<string>();
    let agentCommits = 0;
    const days = new Set<string>();
    const perDay = new Map<string, number>();
    for (const commit of list) {
      const login = commit.author?.login;
      if (login && AGENT_LOGIN_RE.test(login)) {
        agents.add(login[0]!.toUpperCase() + login.slice(1).toLowerCase());
      } else if (login && !BOT_LOGIN_RE.test(login)) {
        people.add(login);
      }
      const agent = agentNameFromMessage(commit.commit.message);
      if (agent) {
        agents.add(agent);
      }
      if (agent || (login && AGENT_LOGIN_RE.test(login))) {
        agentCommits += 1;
      }
      if (commit.commit.author?.date) {
        const day = commit.commit.author.date.slice(0, 10);
        days.add(day);
        perDay.set(day, (perDay.get(day) ?? 0) + 1);
      }
    }

    const base = {
      fullName: repo.full_name,
      name: repo.name,
      owner: repo.owner.login,
      ownerIsOrg: repo.owner.type === "Organization",
      private: repo.private,
      description: repo.description,
      topics: repo.topics ?? [],
      languages: Object.keys(languages ?? {}).slice(0, 4),
      liveUrl,
      liveUrlSource,
      liveStatus,
      lastDeploy: production
        ? {
            environment: production.environment,
            state: status?.state ?? "unknown",
            at: production.created_at,
          }
        : null,
      deployHistory,
      iconUrl,
      pictureUrl,
      lastCommit: list[0]
        ? {
            sha: (list[0].sha ?? "").slice(0, 7),
            message: list[0].commit.message.split("\n")[0]!.slice(0, 120),
            at: list[0].commit.author?.date ?? repo.pushed_at,
            author: list[0].author?.login ?? null,
          }
        : null,
      pushedAt: repo.pushed_at,
      commits30d: list.length,
      commitsCapped: list.length >= 100,
      agentCommits30d: agentCommits,
      activeDays30d: days.size,
      commitsByDay: commitsByDay(perDay, now),
      people: [...people],
      agents: [...agents],
    } satisfies Omit<ImportedProject, "findings" | "stage">;

    return { ...base, stage: inferStage(base), findings: findingsFor(base) };
  });
}
