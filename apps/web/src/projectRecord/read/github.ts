import "server-only";

// Reads what GitHub says in public about a person and their repositories.
// Every value here is GitHub's own answer, kept with the address it came
// from. Nothing is inferred: a missing field stays missing.
//
// Unauthenticated GitHub allows 60 calls an hour per server. A server
// `GITHUB_TOKEN`, or else the sign-in OAuth app's own client id and secret,
// raises that to 5,000 and is sent only to api.github.com as a header. When
// GitHub says stop (403 or 429), reading stops and returns what it has.

import { z } from "zod";

import { publicFetch } from "@/projectRecord/check/picture";

const API = "https://api.github.com";
const USER_AGENT =
  "BuffaloProjectsRead/1.0 (+https://buffaloprojects.com/check)";
const FETCH_TIMEOUT_MS = 8_000;
const DAY_MS = 86_400_000;
/** Repositories pushed longer ago than this are not offered. */
const ACTIVE_DAYS = 180;
const COMMIT_DAYS = 30;
const MAX_HTML_BYTES = 1_000_000;
/** Pictures that are badges, not the project. */
const BADGE_RE =
  /(?:shields\.io|badgen\.net|badge\.fury\.io|travis-ci\.|circleci\.com|codecov\.io|github\.com\/[^/]+\/[^/]+\/(?:actions\/)?workflows|\/badge(?:s)?[/.?]|badge\.svg)/iu;

export interface GitHubProfile {
  readonly login: string;
  readonly name: string | null;
  readonly avatarUrl: string | null;
  readonly bio: string | null;
  /** The site the profile names, as an https address. */
  readonly site: string | null;
  readonly company: string | null;
  readonly location: string | null;
  readonly url: string;
  readonly readAt: string;
}

export interface GitHubRepo {
  readonly fullName: string;
  readonly name: string;
  readonly owner: string;
  readonly url: string;
  readonly description: string | null;
  readonly homepage: string | null;
  readonly topics: readonly string[];
  readonly language: string | null;
  readonly license: string | null;
  readonly stars: number;
  readonly openIssues: number;
  readonly pushedAt: string | null;
  readonly fork: boolean;
  readonly archived: boolean;
}

export interface GitHubCommit {
  readonly sha: string;
  readonly message: string;
  readonly at: string;
  readonly url: string;
}

export interface GitHubRelease {
  readonly tag: string;
  readonly name: string | null;
  readonly at: string;
  readonly url: string;
}

export interface GitHubDeployment {
  readonly id: string;
  readonly environment: string;
  readonly at: string;
  readonly url: string;
}

export interface PublishedPackage {
  readonly registry: "npm" | "pypi";
  readonly name: string;
  readonly url: string;
  readonly version: string;
  readonly at: string | null;
}

export interface GitHubRepoDetail extends GitHubRepo {
  /** Commits in the last 30 days, newest first; null when GitHub didn't say. */
  readonly commits: readonly GitHubCommit[] | null;
  readonly commitsCapped: boolean;
  readonly release: GitHubRelease | null;
  readonly deployments: readonly GitHubDeployment[];
  /** How many people contributed, never who. */
  readonly contributors: number | null;
  readonly picture: { readonly url: string; readonly source: string } | null;
  readonly packages: readonly PublishedPackage[];
  readonly readAt: string;
  /** GitHub asked us to stop partway; what's here is what was read before. */
  readonly limited: boolean;
}

export interface GitHubReadDeps {
  readonly fetcher?: typeof fetch;
  /** Authorization header value; defaults to `githubServerAuthorization()`. Null reads unauthenticated. */
  readonly token?: string | null;
  readonly now?: Date;
}

/** GitHub said stop (403 or 429) before anything could be read. */
export class GitHubLimited extends Error {
  constructor() {
    super("GitHub is limiting reads right now");
    this.name = "GitHubLimited";
  }
}

export class GitHubMissing extends Error {
  constructor(what: string) {
    super(`GitHub shows no public ${what}`);
    this.name = "GitHubMissing";
  }
}

// ---------------------------------------------------------------------------
// The shapes GitHub and the registries answer with. Every field is optional:
// a missing one reads as "not stated", never as a failure.

const maybeText = z.string().nullish();
const maybeCount = z.number().nullish();

const userAnswerSchema = z.object({
  login: maybeText,
  name: maybeText,
  avatar_url: maybeText,
  bio: maybeText,
  blog: maybeText,
  company: maybeText,
  location: maybeText,
  html_url: maybeText,
});

const repoAnswerSchema = z.object({
  full_name: z.string().min(3),
  name: maybeText,
  html_url: maybeText,
  description: maybeText,
  homepage: maybeText,
  topics: z.array(z.string()).nullish(),
  language: maybeText,
  license: z.object({ spdx_id: maybeText, name: maybeText }).nullish(),
  stargazers_count: maybeCount,
  open_issues_count: maybeCount,
  pushed_at: maybeText,
  fork: z.boolean().nullish(),
  archived: z.boolean().nullish(),
  private: z.boolean().nullish(),
});

const commitAnswerSchema = z.object({
  sha: z.string().min(7),
  html_url: z.string().min(1),
  commit: z
    .object({
      message: maybeText,
      author: z.object({ date: maybeText }).nullish(),
      committer: z.object({ date: maybeText }).nullish(),
    })
    .nullish(),
});

const releaseAnswerSchema = z.object({
  tag_name: z.string().min(1),
  name: maybeText,
  published_at: maybeText,
  created_at: maybeText,
  html_url: z.string().min(1),
});

const deploymentAnswerSchema = z.object({
  id: z.union([z.number(), z.string()]),
  environment: maybeText,
  created_at: maybeText,
});

const packageJsonSchema = z.object({
  name: maybeText,
  private: z.boolean().nullish(),
});

const npmAnswerSchema = z.object({
  "dist-tags": z.object({ latest: maybeText }).nullish(),
  repository: z
    .union([
      z.string().transform((url) => ({ url })),
      z.object({ url: maybeText }),
    ])
    .nullish(),
  time: z.record(z.string(), z.string()).nullish(),
});

const pypiAnswerSchema = z.object({
  info: z
    .object({
      version: maybeText,
      home_page: maybeText,
      project_urls: z.record(z.string(), z.string().nullable()).nullish(),
    })
    .nullish(),
  urls: z.array(z.object({ upload_time_iso_8601: maybeText })).nullish(),
});

const listSchema = z.array(z.unknown());

interface Reader {
  readonly fetcher: typeof fetch;
  readonly headers: Headers;
  readonly now: Date;
  limited: boolean;
}

/**
 * How this server identifies itself to GitHub for public reads: a
 * `GITHUB_TOKEN` when set, else the sign-in OAuth app's client credentials.
 */
export function githubServerAuthorization(): string | null {
  const token = process.env["GITHUB_TOKEN"]?.trim();
  if (token) {
    return `Bearer ${token}`;
  }
  const id = process.env["GITHUB_CLIENT_ID"]?.trim();
  const secret = process.env["GITHUB_CLIENT_SECRET"]?.trim();
  return id && secret
    ? `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`
    : null;
}

function readerOf(deps: GitHubReadDeps = {}): Reader {
  const token =
    deps.token === undefined ? githubServerAuthorization() : deps.token;
  const headers = new Headers({
    Accept: "application/vnd.github+json",
    "User-Agent": USER_AGENT,
    "X-GitHub-Api-Version": "2022-11-28",
  });
  if (token) {
    headers.set(
      "Authorization",
      /^(?:Bearer|Basic) /u.test(token) ? token : `Bearer ${token}`,
    );
  }
  return {
    fetcher: deps.fetcher ?? fetch,
    headers,
    now: deps.now ?? new Date(),
    limited: false,
  };
}

type Answer =
  | { readonly status: "ok"; readonly response: Response }
  | { readonly status: "missing" | "limited" | "failed" };

/** One GitHub call. Once GitHub says stop, nothing else is asked this read. */
async function ask(
  reader: Reader,
  path: string,
  accept?: string,
): Promise<Answer> {
  if (reader.limited) {
    return { status: "limited" };
  }
  const headers = new Headers(reader.headers);
  if (accept) {
    headers.set("Accept", accept);
  }
  let response: Response;
  try {
    response = await reader.fetcher(`${API}${path}`, {
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    return { status: "failed" };
  }
  if (response.status === 403 || response.status === 429) {
    reader.limited = true;
    return { status: "limited" };
  }
  // 409 is an empty repository: nothing there, not unknown.
  if ([404, 409, 451].includes(response.status)) {
    return { status: "missing" };
  }
  return response.ok ? { status: "ok", response } : { status: "failed" };
}

/** The answer's body in the shape asked for, or null when it isn't that shape. */
async function bodyAs<T extends z.ZodType>(
  answer: Answer,
  schema: T,
): Promise<z.infer<T> | null> {
  if (answer.status !== "ok") {
    return null;
  }
  try {
    const parsed = schema.safeParse(await answer.response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function text(value: string | null | undefined, max = 300): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function count(value: number | null | undefined): number {
  return value !== null &&
    value !== undefined &&
    Number.isFinite(value) &&
    value >= 0
    ? Math.floor(value)
    : 0;
}

function isoOf(value: string | null | undefined): string | null {
  const time = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

/** An http(s) address from what a profile or repository names; never GitHub itself. */
export function siteAddress(value: string | null | undefined): string | null {
  const raw = text(value, 500);
  if (!raw) {
    return null;
  }
  try {
    const url = new URL(/^https?:\/\//iu.test(raw) ? raw : `https://${raw}`);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.username ||
      url.password ||
      url.port ||
      !url.hostname.includes(".") ||
      /^(?:www\.)?github\.com$/iu.test(url.hostname)
    ) {
      return null;
    }
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

function login(value: string): string {
  const trimmed = value.trim();
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/u.test(trimmed)) {
    throw new GitHubMissing("account by that name");
  }
  return trimmed;
}

/** "owner/name" for a repository reference, or null when it isn't one. */
export function repoFullName(value: string): string | null {
  const match =
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?(?:[/?#].*)?$/u.exec(
      value.trim(),
    ) ??
    /^([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?$/u.exec(
      value.trim(),
    );
  return match ? `${match[1]}/${match[2]}` : null;
}

// ---------------------------------------------------------------------------
// A person

export async function readGitHubProfile(
  name: string,
  deps: GitHubReadDeps = {},
): Promise<GitHubProfile> {
  const reader = readerOf(deps);
  const answer = await ask(reader, `/users/${encodeURIComponent(login(name))}`);
  if (answer.status === "limited") {
    throw new GitHubLimited();
  }
  const user = await bodyAs(answer, userAnswerSchema);
  if (!user) {
    throw new GitHubMissing("account by that name");
  }
  const handle = text(user.login, 40) ?? login(name);
  const avatar = text(user.avatar_url, 500);
  return {
    login: handle,
    name: text(user.name, 120),
    avatarUrl: avatar?.startsWith("https://") ? avatar : null,
    bio: text(user.bio, 300),
    site: siteAddress(user.blog),
    company: text(user.company, 120),
    location: text(user.location, 120),
    url: text(user.html_url, 200) ?? `https://github.com/${handle}`,
    readAt: reader.now.toISOString(),
  };
}

function repoOf(item: z.infer<typeof listSchema>[number]): GitHubRepo | null {
  const parsed = repoAnswerSchema.safeParse(item);
  if (!parsed.success || parsed.data.private === true) {
    return null;
  }
  const repo = parsed.data;
  const fullName = repo.full_name.slice(0, 200);
  const [owner = "", name = ""] = fullName.split("/");
  const spdx = text(repo.license?.spdx_id, 60);
  return {
    fullName,
    name: text(repo.name, 120) ?? name,
    owner,
    url: text(repo.html_url, 300) ?? `https://github.com/${fullName}`,
    description: text(repo.description, 300),
    homepage: siteAddress(repo.homepage),
    topics: (repo.topics ?? []).slice(0, 20),
    language: text(repo.language, 60),
    license:
      spdx && spdx !== "NOASSERTION" ? spdx : text(repo.license?.name, 120),
    stars: count(repo.stargazers_count),
    openIssues: count(repo.open_issues_count),
    pushedAt: isoOf(repo.pushed_at),
    fork: repo.fork === true,
    archived: repo.archived === true,
  };
}

/**
 * A person's own public repositories that are theirs to show: not forks, not
 * archived, pushed in the last 180 days. Newest push first.
 */
export async function readGitHubRepos(
  name: string,
  deps: GitHubReadDeps = {},
): Promise<GitHubRepo[]> {
  const reader = readerOf(deps);
  const cutoff = reader.now.getTime() - ACTIVE_DAYS * DAY_MS;
  const repos: GitHubRepo[] = [];
  for (let page = 1; page <= 3; page += 1) {
    const answer = await ask(
      reader,
      `/users/${encodeURIComponent(login(name))}/repos?type=owner&sort=pushed&per_page=100&page=${page}`,
    );
    if (answer.status === "limited" && page === 1) {
      throw new GitHubLimited();
    }
    const list = await bodyAs(answer, listSchema);
    if (!list) {
      break;
    }
    const page_ = list.map(repoOf);
    for (const repo of page_) {
      if (
        repo &&
        !repo.fork &&
        !repo.archived &&
        repo.pushedAt &&
        Date.parse(repo.pushedAt) >= cutoff
      ) {
        repos.push(repo);
      }
    }
    const oldest = page_.at(-1)?.pushedAt;
    if (list.length < 100 || (oldest && Date.parse(oldest) < cutoff)) {
      break;
    }
  }
  return repos.sort((a, b) =>
    (b.pushedAt ?? "").localeCompare(a.pushedAt ?? ""),
  );
}

// ---------------------------------------------------------------------------
// One repository, read in full

async function readCommits(
  reader: Reader,
  base: string,
): Promise<GitHubCommit[] | null> {
  const since = new Date(
    reader.now.getTime() - COMMIT_DAYS * DAY_MS,
  ).toISOString();
  const answer = await ask(
    reader,
    `${base}/commits?since=${since}&per_page=100`,
  );
  if (answer.status === "missing") {
    return [];
  }
  const list = await bodyAs(answer, listSchema);
  if (!list) {
    return null;
  }
  return list.flatMap((item) => {
    const parsed = commitAnswerSchema.safeParse(item);
    if (!parsed.success) {
      return [];
    }
    const { sha, html_url: url, commit } = parsed.data;
    const at = isoOf(commit?.author?.date) ?? isoOf(commit?.committer?.date);
    if (!at) {
      return [];
    }
    const message =
      (commit?.message ?? "").split("\n")[0]!.trim().slice(0, 200) ||
      `Commit ${sha.slice(0, 7)}`;
    return [{ sha: sha.slice(0, 64), message, at, url: url.slice(0, 400) }];
  });
}

/** How many commits a repository had in the last 30 days (one call; null if unknown). */
export async function countRecentCommits(
  fullName: string,
  deps: GitHubReadDeps = {},
): Promise<number | null> {
  const reader = readerOf(deps);
  const commits = await readCommits(reader, `/repos/${fullName}`);
  if (reader.limited) {
    throw new GitHubLimited();
  }
  return commits ? commits.length : null;
}

async function readRelease(
  reader: Reader,
  base: string,
): Promise<GitHubRelease | null> {
  const release = await bodyAs(
    await ask(reader, `${base}/releases/latest`),
    releaseAnswerSchema,
  );
  const at = isoOf(release?.published_at) ?? isoOf(release?.created_at);
  return release && at
    ? {
        tag: release.tag_name.slice(0, 100),
        name: text(release.name, 200),
        at,
        url: release.html_url.slice(0, 400),
      }
    : null;
}

async function readDeployments(
  reader: Reader,
  base: string,
  repoUrl: string,
): Promise<GitHubDeployment[]> {
  const list = await bodyAs(
    await ask(reader, `${base}/deployments?per_page=20`),
    listSchema,
  );
  const cutoff = reader.now.getTime() - COMMIT_DAYS * DAY_MS;
  return (list ?? [])
    .flatMap((item) => {
      const parsed = deploymentAnswerSchema.safeParse(item);
      const at = parsed.success ? isoOf(parsed.data.created_at) : null;
      if (!parsed.success || !at || Date.parse(at) < cutoff) {
        return [];
      }
      const environment = text(parsed.data.environment, 80) ?? "production";
      return [
        {
          id: String(parsed.data.id),
          environment,
          at,
          url: `${repoUrl}/deployments/${encodeURIComponent(environment)}`,
        },
      ];
    })
    .slice(0, 10);
}

/** The number of contributors, from the last page GitHub's Link header names. */
async function readContributorCount(
  reader: Reader,
  base: string,
): Promise<number | null> {
  const answer = await ask(reader, `${base}/contributors?per_page=1&anon=1`);
  if (answer.status === "missing") {
    return 0;
  }
  if (answer.status !== "ok") {
    return null;
  }
  // An empty repository answers 204 with no body.
  if (answer.response.status === 204) {
    return 0;
  }
  const last = /[?&]page=(\d+)>;\s*rel="last"/u.exec(
    answer.response.headers.get("Link") ?? "",
  )?.[1];
  if (last) {
    await answer.response.body?.cancel().catch(() => undefined);
    return Number(last);
  }
  const list = await bodyAs(answer, listSchema);
  return list ? list.length : null;
}

async function fileText(
  reader: Reader,
  base: string,
  path: string,
): Promise<string | null> {
  const answer = await ask(
    reader,
    `${base}/contents/${path}`,
    "application/vnd.github.raw+json",
  );
  if (answer.status !== "ok") {
    return null;
  }
  const body = await answer.response.text().catch(() => "");
  return body.slice(0, 200_000) || null;
}

/** A registry's JSON answer in the shape asked for; null on any failure. */
async function registryAnswer<T extends z.ZodType>(
  url: string,
  fetcher: typeof fetch,
  schema: T,
): Promise<z.infer<T> | null> {
  try {
    const response = await fetcher(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }
    const parsed = schema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** A registry entry names this repository as its source: it is the same project. */
function pointsAt(value: string | null | undefined, fullName: string): boolean {
  return Boolean(
    value?.toLowerCase().includes(`github.com/${fullName.toLowerCase()}`),
  );
}

async function npmPackage(
  name: string,
  fullName: string,
  fetcher: typeof fetch,
): Promise<PublishedPackage | null> {
  const doc = await registryAnswer(
    `https://registry.npmjs.org/${name.replace("/", "%2F")}`,
    fetcher,
    npmAnswerSchema,
  );
  const latest = text(doc?.["dist-tags"]?.latest, 60);
  if (!latest || !pointsAt(doc?.repository?.url, fullName)) {
    return null;
  }
  return {
    registry: "npm",
    name,
    url: `https://www.npmjs.com/package/${name}`,
    version: latest,
    at: isoOf(doc?.time?.[latest]),
  };
}

async function pypiPackage(
  name: string,
  fullName: string,
  fetcher: typeof fetch,
): Promise<PublishedPackage | null> {
  const doc = await registryAnswer(
    `https://pypi.org/pypi/${encodeURIComponent(name)}/json`,
    fetcher,
    pypiAnswerSchema,
  );
  const version = text(doc?.info?.version, 60);
  const links = [
    doc?.info?.home_page,
    ...Object.values(doc?.info?.project_urls ?? {}),
  ];
  if (!version || !links.some((link) => pointsAt(link, fullName))) {
    return null;
  }
  return {
    registry: "pypi",
    name,
    url: `https://pypi.org/project/${name}/`,
    version,
    at: isoOf(doc?.urls?.[0]?.upload_time_iso_8601),
  };
}

/** The name a pyproject.toml publishes under, from [project] or [tool.poetry]. */
export function pyprojectName(toml: string): string | null {
  const section =
    /^\[(?:project|tool\.poetry)\]\s*$([\s\S]*?)(?=^\[|$(?![\s\S]))/mu.exec(
      toml,
    )?.[1] ?? "";
  return (
    /^\s*name\s*=\s*["']([A-Za-z0-9._-]{1,100})["']/mu.exec(section)?.[1] ??
    null
  );
}

function manifestOf(body: string) {
  try {
    const parsed = packageJsonSchema.safeParse(JSON.parse(body));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function readPackages(
  reader: Reader,
  base: string,
  fullName: string,
): Promise<PublishedPackage[]> {
  const manifest = await fileText(reader, base, "package.json");
  if (manifest) {
    const pkg = manifestOf(manifest);
    const name = text(pkg?.name, 214);
    if (name && pkg?.private !== true && /^(@[\w.-]+\/)?[\w.-]+$/u.test(name)) {
      const found = await npmPackage(name, fullName, reader.fetcher);
      return found ? [found] : [];
    }
    return [];
  }
  const pyproject = await fileText(reader, base, "pyproject.toml");
  const name = pyproject ? pyprojectName(pyproject) : null;
  if (!name) {
    return [];
  }
  const found = await pypiPackage(name, fullName, reader.fetcher);
  return found ? [found] : [];
}

/** The picture a page names for itself (og:image, else twitter:image), https only. */
export function pictureFromPage(html: string, pageUrl: string): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/giu) ?? []) {
    if (
      !/(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["']/iu.test(
        tag,
      )
    ) {
      continue;
    }
    const content = /content=["']([^"']+)["']/iu.exec(tag)?.[1];
    const url = content
      ? httpsUrl(content.replace(/&amp;/gu, "&"), pageUrl)
      : null;
    if (url) {
      return url;
    }
  }
  return null;
}

/** The first picture a README shows that isn't a badge, https only. */
export function pictureFromReadme(
  markdown: string,
  rawBase: string,
): string | null {
  const found = [
    ...markdown.matchAll(
      /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)|<img\b[^>]*\bsrc=["']([^"']+)["']/giu,
    ),
  ].map((match) => match[1] ?? match[2] ?? "");
  for (const candidate of found) {
    if (
      !candidate ||
      candidate.startsWith("data:") ||
      BADGE_RE.test(candidate)
    ) {
      continue;
    }
    const url = httpsUrl(candidate, rawBase);
    if (url && !BADGE_RE.test(url)) {
      return url;
    }
  }
  return null;
}

function httpsUrl(value: string, base: string): string | null {
  try {
    const url = new URL(value, base);
    return url.protocol === "https:" && url.href.length <= 800
      ? url.href
      : null;
  } catch {
    return null;
  }
}

async function pageHtml(
  address: string,
  fetcher: typeof fetch,
): Promise<string | null> {
  const response = await publicFetch(address, fetcher).catch(() => null);
  if (
    !response?.ok ||
    !/html/iu.test(response.headers.get("Content-Type") ?? "")
  ) {
    await response?.body?.cancel().catch(() => undefined);
    return null;
  }
  const body = await response.text().catch(() => "");
  return body.slice(0, MAX_HTML_BYTES);
}

/** A page's own preview picture, with the page it came from. */
export async function readPagePicture(
  address: string,
  fetcher: typeof fetch = fetch,
): Promise<{ readonly url: string; readonly source: string } | null> {
  const html = await pageHtml(address, fetcher);
  const url = html ? pictureFromPage(html, address) : null;
  return url ? { url, source: address } : null;
}

async function readPicture(
  reader: Reader,
  base: string,
  repo: GitHubRepo,
): Promise<GitHubRepoDetail["picture"]> {
  if (repo.homepage) {
    const found = await readPagePicture(repo.homepage, reader.fetcher);
    if (found) {
      return found;
    }
  }
  const readme = await ask(
    reader,
    `${base}/readme`,
    "application/vnd.github.raw+json",
  );
  if (readme.status !== "ok") {
    return null;
  }
  const markdown = (await readme.response.text().catch(() => "")).slice(
    0,
    200_000,
  );
  const url = pictureFromReadme(
    markdown,
    `https://raw.githubusercontent.com/${repo.fullName}/HEAD/`,
  );
  return url ? { url, source: `${repo.url}#readme` } : null;
}

/**
 * Everything one public repository shows. Pass `listed` when the repository
 * came from `readGitHubRepos`, so its own answer isn't asked for again.
 * Throws only when nothing could be read; a stop partway returns `limited`.
 */
export async function readGitHubRepo(
  fullName: string,
  deps: GitHubReadDeps & { readonly listed?: GitHubRepo | undefined } = {},
): Promise<GitHubRepoDetail> {
  const reader = readerOf(deps);
  const name = repoFullName(fullName);
  if (!name) {
    throw new GitHubMissing("repository by that name");
  }
  let repo = deps.listed ?? null;
  if (!repo) {
    const answer = await ask(reader, `/repos/${name}`);
    if (answer.status === "limited") {
      throw new GitHubLimited();
    }
    const body = await bodyAs(answer, z.unknown());
    repo = body === null ? null : repoOf(body);
    if (!repo) {
      throw new GitHubMissing("repository by that name");
    }
  }
  const base = `/repos/${repo.fullName}`;
  const commits = await readCommits(reader, base);
  const release = await readRelease(reader, base);
  const deployments = await readDeployments(reader, base, repo.url);
  const contributors = await readContributorCount(reader, base);
  const packages = await readPackages(reader, base, repo.fullName);
  const picture = await readPicture(reader, base, repo);
  return {
    ...repo,
    commits,
    commitsCapped: (commits?.length ?? 0) >= 100,
    release,
    deployments,
    contributors,
    picture,
    packages,
    readAt: reader.now.toISOString(),
    limited: reader.limited,
  };
}
