/**
 * Codebase scan engine — shared by the Buffalo CLI and MCP server.
 *
 * Detects the *distinct efforts* in a codebase (a monorepo app, a standalone
 * tool, a significant subproject) and returns them as candidate projects the
 * builder can choose to add. It is deterministic (filesystem + git only, no
 * LLM) and — importantly — it does NOT judge the quality of the work. It
 * answers the factual question "is this a distinct, real project?", ranks by
 * neutral activity signals (recency, commit volume) for ordering only, and
 * leaves the decision of what is worth showing to the builder.
 */

import { execFile } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// ── Public types ───────────────────────────────────────────────────────

export type ScanGroupingKind =
  | "workspace-package"
  | "top-level-dir"
  | "language-cluster"
  | "repo-root";

export interface ScanCandidate {
  /** Stable id for the never-list; survives folder renames where possible. */
  key: string;
  title: string;
  summary: string;
  /** Human-readable resume-style summary synthesized from safe project metadata. */
  resumeSummary?: string;
  /** Resume-style bullets synthesized from manifests, README metadata, and git/file signals. */
  resumeBullets?: string[];
  /** Bounded local signals used for synthesis. No raw source file contents. */
  localSignals?: {
    manifests: string[];
    scripts: string[];
    sourceFileCount: number;
    readmeSummary?: string;
  };
  groupingKind: ScanGroupingKind;
  /** Repo-relative paths grouped under this candidate. */
  sourcePaths: string[];
  evidenceUrls: string[];
  githubRepoUrl?: string;
  skills: string[];
  languages: string[];
  recency: { lastCommitAt: string | null; commitCount: number };
  /** Sort signal only (recency + activity + completeness). NOT a quality score. */
  activity: number;
  /** Set when the candidate likely already exists on the builder's account. */
  dedupe?: { matchedExisting: true; reason: "repo-url" | "title" };
}

export interface ScanSkip {
  reason: string;
  count: number;
}

export interface ScanResult {
  cwd: string;
  isGitRepo: boolean;
  scannedAt: string;
  candidates: ScanCandidate[];
  skipped: ScanSkip[];
}

export interface ScanOptions {
  cwd: string;
  now?: Date;
  maxCandidates?: number;
  sinceDays?: number;
  /** Never-list keys to drop before capping. */
  ignoreKeys?: string[];
  /** Existing project repo URLs / titles, for dedupe flagging (not removal). */
  existingRepoUrls?: string[];
  existingTitles?: string[];
}

/** Shape accepted by POST /api/builder/projects (link-only by default). */
export interface NewProjectBody {
  title: string;
  description: string;
  privacy: "link";
  primarySkills: string[];
  githubRepoUrl?: string;
  evidenceBindings: { customUrls: string[] };
}

// ── Heuristic tables ───────────────────────────────────────────────────

const EXCLUDED_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  "out",
  ".next",
  ".turbo",
  "coverage",
  ".cache",
  "vendor",
  "__pycache__",
  ".venv",
  "venv",
  "target",
]);

// Never read the contents of, or surface, anything matching these.
const SECRET_PATTERNS = [
  /^\.env/i,
  /\.pem$/i,
  /\.key$/i,
  /^id_rsa/i,
  /\.p12$/i,
  /\.pfx$/i,
  /\.keystore$/i,
];

const LANGUAGE_BY_EXT: Record<string, string> = {
  ".ts": "TypeScript",
  ".tsx": "TypeScript",
  ".js": "JavaScript",
  ".jsx": "JavaScript",
  ".mjs": "JavaScript",
  ".py": "Python",
  ".rb": "Ruby",
  ".go": "Go",
  ".rs": "Rust",
  ".java": "Java",
  ".kt": "Kotlin",
  ".swift": "Swift",
  ".c": "C",
  ".h": "C",
  ".cpp": "C++",
  ".cc": "C++",
  ".cs": "C#",
  ".php": "PHP",
  ".scala": "Scala",
  ".ex": "Elixir",
  ".exs": "Elixir",
  ".sol": "Solidity",
  ".sh": "Shell",
  ".vue": "Vue",
  ".svelte": "Svelte",
  ".dart": "Dart",
  ".sql": "SQL",
};

const MANIFESTS = [
  "package.json",
  "pyproject.toml",
  "requirements.txt",
  "Cargo.toml",
  "go.mod",
  "Gemfile",
  "pom.xml",
  "build.gradle",
  "composer.json",
];

const SCRIPT_LABELS: Record<string, string> = {
  dev: "local development workflow",
  build: "production build workflow",
  test: "test workflow",
  lint: "linting workflow",
  typecheck: "type safety workflow",
  start: "runtime start command",
  deploy: "deployment workflow",
};

// package.json dependency → skill label.
const DEP_SKILLS: Record<string, string> = {
  react: "React",
  next: "Next.js",
  vue: "Vue",
  svelte: "Svelte",
  "@angular/core": "Angular",
  express: "Express",
  fastify: "Fastify",
  "@nestjs/core": "NestJS",
  tailwindcss: "Tailwind CSS",
  prisma: "Prisma",
  "firebase-admin": "Firebase",
  firebase: "Firebase",
  three: "Three.js",
  "framer-motion": "Framer Motion",
  zod: "Zod",
  vitest: "Vitest",
  jest: "Jest",
  playwright: "Playwright",
  electron: "Electron",
  "react-native": "React Native",
  graphql: "GraphQL",
};

// ── Small fs/git helpers ───────────────────────────────────────────────

async function isDir(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function readOptional(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return null;
  }
}

async function readJson(path: string): Promise<Record<string, unknown> | null> {
  const text = await readOptional(path);
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function isSecret(name: string): boolean {
  return SECRET_PATTERNS.some((p) => p.test(name));
}

function extname(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

const URL_RE = /\bhttps?:\/\/[^\s<>()"']+/gi;

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

/** Walk a tree collecting repo-relative file paths, skipping junk + secrets. */
async function walk(root: string, maxFiles = 6000): Promise<string[]> {
  const out: string[] = [];

  async function visit(dir: string, depth: number): Promise<void> {
    if (out.length >= maxFiles || depth > 6) {
      return;
    }
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (out.length >= maxFiles) {
        return;
      }
      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name) || entry.name.startsWith(".")) {
          continue;
        }
        await visit(join(dir, entry.name), depth + 1);
      } else if (!isSecret(entry.name)) {
        out.push(relative(root, join(dir, entry.name)));
      }
    }
  }

  await visit(root, 0);
  return out;
}

function normalizeGitHubUrl(
  raw: string | undefined | null,
): string | undefined {
  if (!raw) {
    return undefined;
  }
  const value = raw.trim().replace(/^git\+/, "");
  const ssh = /^git@github\.com:(.+?)(?:\.git)?$/.exec(value);
  if (ssh?.[1]) {
    return `https://github.com/${ssh[1]}`;
  }
  const https = /^https?:\/\/github\.com\/(.+?)(?:\.git)?$/.exec(value);
  if (https?.[1]) {
    return `https://github.com/${https[1]}`;
  }
  return undefined;
}

interface GitCommit {
  date: string;
  files: string[];
}

interface GitData {
  isRepo: boolean;
  remoteUrl?: string;
  commits: GitCommit[];
}

async function readGit(root: string, sinceDays: number): Promise<GitData> {
  let isRepo = false;
  try {
    await execFileAsync("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd: root,
    });
    isRepo = true;
  } catch {
    return { isRepo: false, commits: [] };
  }

  let remoteUrl: string | undefined;
  try {
    const { stdout } = await execFileAsync(
      "git",
      ["remote", "get-url", "origin"],
      {
        cwd: root,
      },
    );
    remoteUrl = stdout.trim() || undefined;
  } catch {
    // No origin remote is fine.
  }

  const commits: GitCommit[] = [];
  try {
    const { stdout } = await execFileAsync(
      "git",
      [
        "log",
        `--since=${sinceDays} days ago`,
        "--name-only",
        "--pretty=format:\u0001%cI",
      ],
      { cwd: root, maxBuffer: 20 * 1024 * 1024 },
    );
    let current: GitCommit | null = null;
    for (const line of stdout.split(/\r?\n/)) {
      if (line.startsWith("\u0001")) {
        current = { date: line.slice(1), files: [] };
        commits.push(current);
      } else if (line.trim() && current) {
        current.files.push(line.trim());
      }
    }
  } catch {
    // Shallow clones / empty history are fine.
  }

  return { isRepo, remoteUrl, commits };
}

function recencyFor(
  git: GitData,
  relDir: string,
): {
  lastCommitAt: string | null;
  commitCount: number;
} {
  const prefix = relDir === "." ? "" : `${relDir}/`;
  let count = 0;
  let last: string | null = null;
  for (const commit of git.commits) {
    const touches =
      prefix === "" || commit.files.some((f) => f.startsWith(prefix));
    if (!touches) {
      continue;
    }
    count += 1;
    if (!last || commit.date > last) {
      last = commit.date;
    }
  }
  return { lastCommitAt: last, commitCount: count };
}

// ── Inference helpers ──────────────────────────────────────────────────

function humanize(name: string): string {
  return name
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function stripScope(name: string): string {
  return name.replace(/^@[^/]+\//, "");
}

function firstPathSegment(path: string): string {
  return path.split(/[\\/]/)[0] ?? path;
}

function topLanguages(relFiles: string[]): string[] {
  const counts = new Map<string, number>();
  for (const file of relFiles) {
    const lang = LANGUAGE_BY_EXT[extname(file)];
    if (lang) {
      counts.set(lang, (counts.get(lang) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([lang]) => lang);
}

function depSkills(pkg: Record<string, unknown> | null): string[] {
  if (!pkg) {
    return [];
  }
  const deps = {
    ...(pkg["dependencies"] as Record<string, string> | undefined),
    ...(pkg["devDependencies"] as Record<string, string> | undefined),
  };
  const skills: string[] = [];
  for (const dep of Object.keys(deps)) {
    const skill = DEP_SKILLS[dep];
    if (skill && !skills.includes(skill)) {
      skills.push(skill);
    }
  }
  return skills;
}

function scriptSignals(pkg: Record<string, unknown> | null): string[] {
  const scripts = pkg?.["scripts"];
  if (!scripts || typeof scripts !== "object" || Array.isArray(scripts)) {
    return [];
  }
  return Object.keys(scripts as Record<string, unknown>)
    .filter((name) => SCRIPT_LABELS[name])
    .slice(0, 8);
}

function meaningfulSummary(value: string | undefined): boolean {
  if (!value?.trim()) {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return (
    normalized.length >= 24 &&
    !/^typescript project\.?$/.test(normalized) &&
    !/^javascript project\.?$/.test(normalized) &&
    !/^project from the codebase\.?$/.test(normalized)
  );
}

function joinHuman(items: string[]): string {
  if (items.length <= 1) {
    return items[0] ?? "";
  }
  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function projectKind(skills: string[], languages: string[]): string {
  if (skills.includes("Next.js")) {
    return "full-stack web application";
  }
  if (skills.includes("React")) {
    return "frontend application";
  }
  if (skills.includes("Express") || skills.includes("Fastify")) {
    return "backend service";
  }
  if (skills.includes("Playwright") || skills.includes("Vitest")) {
    return "developer tooling project";
  }
  if (languages.includes("Python")) {
    return "Python project";
  }
  if (languages.includes("Swift")) {
    return "Swift application";
  }
  return "software project";
}

function synthesizeResumeSummary(input: {
  title: string;
  baseSummary: string;
  skills: string[];
  languages: string[];
  recency: { lastCommitAt: string | null; commitCount: number };
  sourceFileCount: number;
}): string {
  if (meaningfulSummary(input.baseSummary)) {
    return input.baseSummary.trim().replace(/\s+/g, " ").slice(0, 500);
  }
  const stack = input.skills.length
    ? ` built with ${joinHuman(input.skills.slice(0, 5))}`
    : input.languages.length
      ? ` built in ${joinHuman(input.languages.slice(0, 3))}`
      : "";
  const activity =
    input.recency.commitCount > 0
      ? ` with ${input.recency.commitCount} recent commit${
          input.recency.commitCount === 1 ? "" : "s"
        }`
      : "";
  const size =
    input.sourceFileCount > 0
      ? ` across ${input.sourceFileCount} source file${
          input.sourceFileCount === 1 ? "" : "s"
        }`
      : "";
  return `${input.title} is a ${projectKind(input.skills, input.languages)}${stack}${activity}${size}.`;
}

function synthesizeResumeBullets(input: {
  groupingKind: ScanGroupingKind;
  skills: string[];
  languages: string[];
  scripts: string[];
  recency: { lastCommitAt: string | null; commitCount: number };
  sourceFileCount: number;
  hasReadme: boolean;
  hasEvidence: boolean;
}): string[] {
  const bullets: string[] = [];
  if (input.skills.length > 0) {
    bullets.push(`Built with ${joinHuman(input.skills.slice(0, 6))}.`);
  } else if (input.languages.length > 0) {
    bullets.push(
      `Implemented primarily in ${joinHuman(input.languages.slice(0, 3))}.`,
    );
  }
  if (input.recency.commitCount > 0) {
    bullets.push(
      `Shows active development with ${input.recency.commitCount} recent commit${
        input.recency.commitCount === 1 ? "" : "s"
      }.`,
    );
  }
  if (input.scripts.length > 0) {
    bullets.push(
      `Includes ${joinHuman(
        input.scripts.map((script) => SCRIPT_LABELS[script] ?? script),
      )}.`,
    );
  }
  if (input.hasReadme || input.hasEvidence) {
    bullets.push(
      `Has inspectable project context${input.hasEvidence ? " and external evidence" : ""}.`,
    );
  }
  if (bullets.length === 0 && input.sourceFileCount > 0) {
    bullets.push(
      `Contains ${input.sourceFileCount} source files grouped as a ${input.groupingKind}.`,
    );
  }
  return bullets.slice(0, 4);
}

/** README h1 or first real paragraph, trimmed; plus any URLs found in it. */
async function readReadme(dirAbs: string): Promise<{
  summary?: string;
  urls: string[];
}> {
  for (const name of ["README.md", "readme.md", "Readme.md", "README.mdx"]) {
    const text = await readOptional(join(dirAbs, name));
    if (!text) {
      continue;
    }
    const urls = [...text.matchAll(URL_RE)].map((m) => m[0]).slice(0, 6);
    const lines = text.split(/\r?\n/);
    const h1 = lines.find((l) => /^#\s+\S/.test(l));
    let summary: string | undefined;
    if (h1) {
      summary = h1.replace(/^#\s+/, "").trim();
    }
    const paraLines: string[] = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        if (paraLines.length > 0) {
          break;
        }
        continue;
      }
      if (
        paraLines.length === 0 &&
        (trimmed.startsWith("#") ||
          trimmed.startsWith("!") ||
          trimmed.startsWith("[") ||
          trimmed.startsWith("```"))
      ) {
        continue;
      }
      paraLines.push(trimmed);
    }
    const para = paraLines.join(" ");
    if (para && (!summary || !meaningfulSummary(summary))) {
      summary = para;
    }
    return { summary: summary?.slice(0, 200), urls };
  }
  return { urls: [] };
}

function computeActivity(
  recency: { lastCommitAt: string | null; commitCount: number },
  hasManifest: boolean,
  hasReadme: boolean,
  now: Date,
): number {
  let score = recency.commitCount * 2;
  if (recency.lastCommitAt) {
    const days =
      (now.getTime() - new Date(recency.lastCommitAt).getTime()) /
      (1000 * 60 * 60 * 24);
    score += Math.max(0, 30 - days);
  }
  if (hasManifest) {
    score += 6;
  }
  if (hasReadme) {
    score += 4;
  }
  return Math.round(score);
}

// ── Candidate construction ─────────────────────────────────────────────

async function buildCandidate(opts: {
  root: string;
  dirAbs: string;
  kind: ScanGroupingKind;
  allFiles: string[];
  git: GitData;
  now: Date;
}): Promise<ScanCandidate | null> {
  const { root, dirAbs, kind, allFiles, git, now } = opts;
  const relDir = relative(root, dirAbs) || ".";
  const prefix = relDir === "." ? "" : `${relDir}/`;
  const myFiles = allFiles.filter((f) => prefix === "" || f.startsWith(prefix));
  if (myFiles.length === 0 && kind !== "repo-root") {
    return null;
  }

  const pkg = await readJson(join(dirAbs, "package.json"));
  const readme = await readReadme(dirAbs);
  const languages = topLanguages(myFiles);
  const sourceFileCount = myFiles.filter(
    (file) => LANGUAGE_BY_EXT[extname(file)],
  ).length;

  const repoName = normalizeGitHubUrl(git.remoteUrl)?.split("/").pop();
  const pkgName =
    typeof pkg?.["name"] === "string" ? (pkg["name"] as string) : undefined;
  const title =
    kind === "repo-root"
      ? humanize(repoName ?? basename(root))
      : pkgName
        ? stripScope(pkgName)
        : humanize(basename(dirAbs));

  const pkgDescription =
    typeof pkg?.["description"] === "string"
      ? (pkg["description"] as string)
      : undefined;
  const summary =
    pkgDescription?.trim() ||
    readme.summary ||
    (languages[0] ? `${languages[0]} project.` : "Project from the codebase.");

  const evidenceUrls: string[] = [];
  const homepage =
    typeof pkg?.["homepage"] === "string"
      ? (pkg["homepage"] as string)
      : undefined;
  if (homepage && isHttpUrl(homepage)) {
    evidenceUrls.push(homepage);
  }
  for (const url of readme.urls) {
    if (isHttpUrl(url) && !evidenceUrls.includes(url)) {
      evidenceUrls.push(url);
    }
  }

  const pkgRepo =
    typeof pkg?.["repository"] === "string"
      ? (pkg["repository"] as string)
      : ((pkg?.["repository"] as { url?: string } | undefined)?.url ??
        undefined);
  const githubRepoUrl =
    normalizeGitHubUrl(pkgRepo) ?? normalizeGitHubUrl(git.remoteUrl);

  const skills = [...languages.slice(0, 4), ...depSkills(pkg)].filter(
    (s, i, arr) => arr.indexOf(s) === i,
  );
  const scripts = scriptSignals(pkg);

  const recency = recencyFor(git, relDir);
  const hasManifest = MANIFESTS.some((m) =>
    myFiles.some((f) => f === `${prefix}${m}` || (prefix === "" && f === m)),
  );
  const hasReadme =
    Boolean(readme.summary) || myFiles.some((f) => /readme\.mdx?$/i.test(f));
  const manifests = MANIFESTS.filter((m) =>
    myFiles.some((f) => f === `${prefix}${m}` || (prefix === "" && f === m)),
  );
  const resumeSummary = synthesizeResumeSummary({
    title,
    baseSummary: summary,
    skills,
    languages,
    recency,
    sourceFileCount,
  });
  const resumeBullets = synthesizeResumeBullets({
    groupingKind: kind,
    skills,
    languages,
    scripts,
    recency,
    sourceFileCount,
    hasReadme,
    hasEvidence: evidenceUrls.length > 0 || Boolean(githubRepoUrl),
  });

  const key =
    kind === "workspace-package" && pkgName
      ? `pkg:${pkgName}`
      : kind === "repo-root"
        ? `repo:${normalizeGitHubUrl(git.remoteUrl) ?? basename(root)}`
        : `path:${relDir}`;

  return {
    key,
    title: title.slice(0, 200),
    summary: summary.slice(0, 500),
    resumeSummary,
    resumeBullets,
    localSignals: {
      manifests,
      scripts,
      sourceFileCount,
      readmeSummary: readme.summary,
    },
    groupingKind: kind,
    sourcePaths: relDir === "." ? ["."] : [relDir],
    evidenceUrls: evidenceUrls.slice(0, 8),
    githubRepoUrl,
    skills: skills.slice(0, 8),
    languages,
    recency,
    activity: computeActivity(recency, hasManifest, hasReadme, now),
  };
}

// ── Workspace discovery ────────────────────────────────────────────────

async function workspaceGlobs(root: string): Promise<string[]> {
  const globs: string[] = [];
  const pkg = await readJson(join(root, "package.json"));
  const ws = pkg?.["workspaces"];
  if (Array.isArray(ws)) {
    globs.push(...ws.filter((g): g is string => typeof g === "string"));
  } else if (ws && Array.isArray((ws as { packages?: unknown }).packages)) {
    globs.push(
      ...(ws as { packages: unknown[] }).packages.filter(
        (g): g is string => typeof g === "string",
      ),
    );
  }
  const pnpm = await readOptional(join(root, "pnpm-workspace.yaml"));
  if (pnpm) {
    for (const line of pnpm.split(/\r?\n/)) {
      const m = /^\s*-\s*["']?([^"'#\s]+)["']?/.exec(line);
      if (m?.[1]) {
        globs.push(m[1]);
      }
    }
  }
  return [...new Set(globs)];
}

async function dirsForGlob(root: string, glob: string): Promise<string[]> {
  const stripped = glob.replace(/\/\*\*?$/, "");
  const base = join(root, stripped);
  if (stripped === glob) {
    return (await isDir(base)) ? [base] : [];
  }
  try {
    const entries = await readdir(base, { withFileTypes: true });
    return entries
      .filter(
        (e) =>
          e.isDirectory() &&
          !EXCLUDED_DIRS.has(e.name) &&
          !e.name.startsWith("."),
      )
      .map((e) => join(base, e.name));
  } catch {
    return [];
  }
}

async function topLevelDirs(root: string): Promise<string[]> {
  try {
    const entries = await readdir(root, { withFileTypes: true });
    return entries
      .filter(
        (e) =>
          e.isDirectory() &&
          !EXCLUDED_DIRS.has(e.name) &&
          !e.name.startsWith("."),
      )
      .map((e) => join(root, e.name));
  } catch {
    return [];
  }
}

async function hasManifestIn(dirAbs: string): Promise<boolean> {
  for (const m of MANIFESTS) {
    if (await readOptional(join(dirAbs, m))) {
      return true;
    }
  }
  return false;
}

const IMPLEMENTATION_WORKSPACE_DIRS = new Set([
  "apps",
  "packages",
  "libs",
  "services",
]);

async function shouldCollapseWorkspaceCandidates(opts: {
  root: string;
  workspaceDirs: string[];
  candidates: ScanCandidate[];
}): Promise<boolean> {
  const { root, workspaceDirs, candidates } = opts;
  if (candidates.length <= 1) {
    return false;
  }

  const relDirs = workspaceDirs.map((dir) => relative(root, dir));
  const conventionalLayout = relDirs.every((dir) =>
    IMPLEMENTATION_WORKSPACE_DIRS.has(firstPathSegment(dir)),
  );
  if (!conventionalLayout) {
    return false;
  }

  const rootPkg = await readJson(join(root, "package.json"));
  const readme = await readReadme(root);
  const rootName =
    typeof rootPkg?.["name"] === "string" ? rootPkg["name"] : undefined;
  const rootHasProductIdentity =
    meaningfulSummary(readme.summary) ||
    (typeof rootName === "string" &&
      !/\b(monorepo|workspace|repo)\b/i.test(rootName));

  return rootPkg?.["private"] === true && rootHasProductIdentity;
}

function unique<T>(items: T[]): T[] {
  return items.filter((item, index, arr) => arr.indexOf(item) === index);
}

function collapseWorkspaceCandidates(
  rootCandidate: ScanCandidate,
  children: ScanCandidate[],
): ScanCandidate {
  const skills = unique([
    ...rootCandidate.skills,
    ...children.flatMap((child) => child.skills),
  ]).slice(0, 8);
  const languages = unique([
    ...rootCandidate.languages,
    ...children.flatMap((child) => child.languages),
  ]);
  const scripts = unique([
    ...(rootCandidate.localSignals?.scripts ?? []),
    ...children.flatMap((child) => child.localSignals?.scripts ?? []),
  ]).slice(0, 8);
  const manifests = unique([
    ...(rootCandidate.localSignals?.manifests ?? []),
    ...children.flatMap((child) =>
      (child.localSignals?.manifests ?? []).map((manifest) =>
        child.sourcePaths[0] && child.sourcePaths[0] !== "."
          ? `${child.sourcePaths[0]}/${manifest}`
          : manifest,
      ),
    ),
  ]).slice(0, 12);
  const evidenceUrls = unique([
    ...rootCandidate.evidenceUrls,
    ...children.flatMap((child) => child.evidenceUrls),
  ]).slice(0, 8);
  const sourceFileCount =
    rootCandidate.localSignals?.sourceFileCount ??
    children.reduce(
      (sum, child) => sum + (child.localSignals?.sourceFileCount ?? 0),
      0,
    );

  return {
    ...rootCandidate,
    skills,
    languages,
    evidenceUrls,
    resumeSummary: synthesizeResumeSummary({
      title: rootCandidate.title,
      baseSummary: rootCandidate.summary,
      skills,
      languages,
      recency: rootCandidate.recency,
      sourceFileCount,
    }),
    resumeBullets: synthesizeResumeBullets({
      groupingKind: rootCandidate.groupingKind,
      skills,
      languages,
      scripts,
      recency: rootCandidate.recency,
      sourceFileCount,
      hasReadme: Boolean(rootCandidate.localSignals?.readmeSummary),
      hasEvidence:
        evidenceUrls.length > 0 || Boolean(rootCandidate.githubRepoUrl),
    }),
    localSignals: {
      manifests,
      scripts,
      sourceFileCount,
      readmeSummary: rootCandidate.localSignals?.readmeSummary,
    },
  };
}

// ── Entry point ────────────────────────────────────────────────────────

export async function scanCodebase(options: ScanOptions): Promise<ScanResult> {
  const now = options.now ?? new Date();
  const maxCandidates = options.maxCandidates ?? 25;
  const sinceDays = options.sinceDays ?? 90;
  const ignore = new Set(options.ignoreKeys ?? []);
  const existingRepoUrls = new Set(
    (options.existingRepoUrls ?? [])
      .map((u) => normalizeGitHubUrl(u) ?? u.trim().toLowerCase())
      .filter(Boolean),
  );
  const existingTitles = new Set(
    (options.existingTitles ?? []).map((t) => t.trim().toLowerCase()),
  );

  const git = await readGit(options.cwd, sinceDays);
  const allFiles = await walk(options.cwd);
  const skipped: ScanSkip[] = [];

  // 1. Workspaces may be independent projects or implementation components.
  const globs = await workspaceGlobs(options.cwd);
  const workspaceDirs: string[] = [];
  for (const glob of globs) {
    for (const dir of await dirsForGlob(options.cwd, glob)) {
      if (await readOptional(join(dir, "package.json"))) {
        workspaceDirs.push(dir);
      }
    }
  }

  let raw: (ScanCandidate | null)[] = [];

  if (workspaceDirs.length > 0) {
    const workspaceCandidates = (
      await Promise.all(
        [...new Set(workspaceDirs)].map((dirAbs) =>
          buildCandidate({
            root: options.cwd,
            dirAbs,
            kind: "workspace-package",
            allFiles,
            git,
            now,
          }),
        ),
      )
    ).filter((candidate): candidate is ScanCandidate => candidate !== null);

    if (
      await shouldCollapseWorkspaceCandidates({
        root: options.cwd,
        workspaceDirs: [...new Set(workspaceDirs)],
        candidates: workspaceCandidates,
      })
    ) {
      const rootCandidate = await buildCandidate({
        root: options.cwd,
        dirAbs: options.cwd,
        kind: "repo-root",
        allFiles,
        git,
        now,
      });
      raw = rootCandidate
        ? [collapseWorkspaceCandidates(rootCandidate, workspaceCandidates)]
        : workspaceCandidates;
      if (rootCandidate) {
        skipped.push({
          reason: "workspace-components-collapsed",
          count: workspaceCandidates.length,
        });
      }
    } else {
      raw = workspaceCandidates;
    }
  } else {
    // 2. Top-level dirs that look like their own effort.
    const dirs = await topLevelDirs(options.cwd);
    const built: (ScanCandidate | null)[] = [];
    for (const dirAbs of dirs) {
      const manifest = await hasManifestIn(dirAbs);
      const relDir = relative(options.cwd, dirAbs);
      const sourceCount = allFiles.filter(
        (f) => f.startsWith(`${relDir}/`) && LANGUAGE_BY_EXT[extname(f)],
      ).length;
      if (manifest || sourceCount >= 3) {
        built.push(
          await buildCandidate({
            root: options.cwd,
            dirAbs,
            kind: manifest ? "top-level-dir" : "language-cluster",
            allFiles,
            git,
            now,
          }),
        );
      }
    }
    raw = built;

    // 3. Repo-root fallback when nothing else grouped.
    if (raw.filter(Boolean).length === 0) {
      raw = [
        await buildCandidate({
          root: options.cwd,
          dirAbs: options.cwd,
          kind: "repo-root",
          allFiles,
          git,
          now,
        }),
      ];
    }
  }

  let candidates = raw.filter((c): c is ScanCandidate => c !== null);

  // Never-list filtering (explicit builder choice).
  const beforeIgnore = candidates.length;
  candidates = candidates.filter((c) => !ignore.has(c.key));
  if (beforeIgnore !== candidates.length) {
    skipped.push({
      reason: "never-list",
      count: beforeIgnore - candidates.length,
    });
  }

  // Dedupe flagging vs the account (flag, never drop).
  for (const c of candidates) {
    const repoMatch = c.githubRepoUrl && existingRepoUrls.has(c.githubRepoUrl);
    const titleMatch = existingTitles.has(c.title.trim().toLowerCase());
    if (repoMatch) {
      c.dedupe = { matchedExisting: true, reason: "repo-url" };
    } else if (titleMatch) {
      c.dedupe = { matchedExisting: true, reason: "title" };
    }
  }

  // Sort by activity (ordering only), then cap.
  candidates.sort((a, b) => b.activity - a.activity);
  if (candidates.length > maxCandidates) {
    skipped.push({
      reason: "over-cap",
      count: candidates.length - maxCandidates,
    });
    candidates = candidates.slice(0, maxCandidates);
  }

  return {
    cwd: options.cwd,
    isGitRepo: git.isRepo,
    scannedAt: now.toISOString(),
    candidates,
    skipped,
  };
}

/** Convert a chosen candidate into a link-only POST /api/builder/projects body. */
export function candidateToProjectInput(
  candidate: ScanCandidate,
): NewProjectBody {
  const body: NewProjectBody = {
    title: candidate.title.slice(0, 500),
    description: candidate.summary.slice(0, 2000),
    privacy: "link",
    primarySkills: candidate.skills.slice(0, 8),
    evidenceBindings: {
      customUrls: candidate.evidenceUrls.filter(isHttpUrl).slice(0, 10),
    },
  };
  if (candidate.githubRepoUrl) {
    body.githubRepoUrl = candidate.githubRepoUrl;
  }
  return body;
}
