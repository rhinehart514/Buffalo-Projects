// Probes for `pnpm status`. Every section runs on its own: a probe that throws
// or times out becomes { state: "unknown", reason } and the rest still run.
// Nothing here writes to git, GitHub, Vercel or the refresh setup.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { checkCrons } from "../check-crons.mjs";
import {
  auditDate,
  classifyWorktree,
  consecutiveStepFailures,
  countStatusPorcelain,
  envKeyNames,
  hoursBetween,
  liveSnapshotAlert,
  newestLogPerDay,
  parseAuditHeadline,
  parseRefreshLog,
  parseWorktreePorcelain,
} from "./parse.mjs";

const HOME = homedir();
export const LOG_DIR = join(HOME, "Library", "Logs", "buffalo-projects");
export const STATUS_DIR = join(LOG_DIR, "status");
const ENV_FILE =
  process.env["BUFFALO_REFRESH_ENV"] ??
  join(HOME, ".config", "buffalo-projects", "refresh.env");
const INSTALLED_REFRESH = join(HOME, ".buffalo-projects", "refresh-data-local.sh");
const SITE = process.env["BUFFALO_STATUS_SITE"] ?? "https://buffaloprojects.com";

// Mirrors STALE_AFTER_HOURS in apps/web/src/ops/dataFreshness.ts.
const STALE_AFTER_HOURS = 36;
// A daily refresh publishes by about 08:00, so a snapshot past this missed a day.
const LIVE_SNAPSHOT_WARN_AFTER_HOURS = 26;
// The refresh runs at 07:17 daily; a log older than this means a missed day.
const REFRESH_MISSED_AFTER_HOURS = 30;
// Steps print as they go; a log this fresh belongs to a run still in progress.
const REFRESH_RUNNING_WITHIN_HOURS = 0.25;
const TRUST_RED_PCT = 25;
const TRUST_WARN_PCT = 10;
const TRUST_STALE_DAYS = 14;

// Keys the refresh needs, and keys whose absence quietly turns a feature off.
export const REQUIRED_ENV_KEYS = ["TYPESAFE_API_KEY", "FIREBASE_SERVICE_ACCOUNT_BASE64"];
export const OWED_ENV_KEYS = [
  { keys: ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"], why: "saved-search digests only render, never send" },
  { keys: ["UNSUBSCRIBE_SECRET"], why: "digests cannot carry unsubscribe links, so they are not sent" },
  { keys: ["JOB_REPORT_IP_SALT"], why: "repeat job reports only group within one server process (a Vercel production variable)" },
  { keys: ["GOOGLE_INDEXING_SERVICE_ACCOUNT_BASE64"], why: "Google Indexing API notifications are skipped" },
  { keys: ["INDEXNOW_KEY"], why: "IndexNow (Bing and others) notifications are skipped" },
];

/** The main checkout, even when this runs from a linked worktree. */
export function resolveRepoRoot() {
  const fromEnv = process.env["BUFFALO_STATUS_REPO"];
  if (fromEnv) return resolve(fromEnv);
  const here = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const common = run("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: here });
  return common.ok ? dirname(common.stdout) : here;
}

function run(command, args, { cwd, timeout = 20_000 } = {}) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", timeout });
  const ok = result.status === 0 && !result.error;
  return {
    ok,
    stdout: (result.stdout ?? "").trim(),
    reason: ok
      ? null
      : result.error?.code === "ETIMEDOUT"
        ? `${command} timed out`
        : (result.error?.message ?? (result.stderr ?? "").trim().split("\n")[0] ?? `${command} failed`),
  };
}

function git(repo, args, timeout) {
  return run("git", ["-C", repo, ...args], { timeout });
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

async function fetchJson(url, { headers, timeout = 15_000 } = {}) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) });
  const body = await response.text();
  let json = null;
  try {
    json = JSON.parse(body);
  } catch {
    // Non-JSON bodies are reported by status code below.
  }
  return { status: response.status, ok: response.ok, json };
}

function stateFrom(alerts) {
  if (alerts.some((alert) => alert.level === "red")) return "red";
  if (alerts.some((alert) => alert.level === "warn")) return "warn";
  return "ok";
}

async function section(name, probe) {
  try {
    const result = await probe();
    const alerts = result.alerts ?? [];
    return { state: result.state ?? stateFrom(alerts), ...result, alerts };
  } catch (error) {
    return {
      state: "unknown",
      reason: `${name} probe failed: ${error?.message ?? String(error)}`,
      alerts: [],
    };
  }
}

function collectRefresh(now, repo) {
  if (!existsSync(LOG_DIR)) return { state: "unknown", reason: `no log directory at ${LOG_DIR}` };
  const days = newestLogPerDay(readdirSync(LOG_DIR));
  if (days.length === 0) return { state: "unknown", reason: "no refresh-*.log files" };

  const runs = days.slice(0, 14).map((day) => ({
    ...day,
    parsed: parseRefreshLog(readFileSync(join(LOG_DIR, day.name), "utf8")),
  }));
  const newest = runs[0];
  const streaks = consecutiveStepFailures(runs);
  const logPath = join(LOG_DIR, newest.name);
  const ageHours = hoursBetween(statSync(logPath).mtime.toISOString(), now);
  const alerts = [];

  if (ageHours != null && ageHours > REFRESH_MISSED_AFTER_HOURS) {
    alerts.push({ level: "red", text: `Refresh has not run for ${Math.round(ageHours)}h (last log ${newest.name})` });
  }
  // A log written to in the last few minutes is a run still going, not one that stopped.
  const running = newest.parsed.overall === "aborted" && ageHours != null && ageHours < REFRESH_RUNNING_WITHIN_HOURS;
  if (running) {
    alerts.push({ level: "warn", text: `Refresh ${newest.date} is running, now in "${newest.parsed.steps.at(-1)?.name}"` });
  } else if (newest.parsed.overall === "aborted") {
    const stoppedIn = newest.parsed.failedSteps.at(-1);
    const reason = newest.parsed.steps.find((step) => step.name === stoppedIn)?.reason;
    const why = reason && reason !== "the run stopped during this step" ? `: ${reason}` : "";
    alerts.push({ level: "red", text: `Refresh ${newest.date} stopped in "${stoppedIn}"${why}` });
  } else if (newest.parsed.overall === "needs-attention") {
    const s = newest.parsed.summary;
    alerts.push({ level: "red", text: `Refresh ${newest.date} reported jobs ${s.jobs}, events ${s.events}, live ${s.live}` });
  } else if (newest.parsed.overall === "skipped") {
    alerts.push({ level: "red", text: `Refresh ${newest.date} skipped: ${newest.parsed.skippedReason}` });
  } else if (newest.parsed.overall === "stood-down") {
    alerts.push({ level: "warn", text: `Refresh ${newest.date}: ${newest.parsed.skippedReason}` });
  }
  for (const name of newest.parsed.hiddenFailures) {
    const step = newest.parsed.steps.find((candidate) => candidate.name === name);
    const days = streaks[name] ?? 1;
    alerts.push({
      level: "red",
      text: `Refresh step "${name}" failed while the run said done (${days} day${days === 1 ? "" : "s"} running): ${step?.reason ?? ""}`.trim(),
    });
  }
  for (const step of newest.parsed.steps.filter((candidate) => candidate.status === "degraded")) {
    alerts.push({ level: "warn", text: `Refresh step "${step.name}": ${step.notes.join("; ")}` });
  }

  const reports = collectReports(newest.date);
  alerts.push(...reports.alerts);
  const drift = refreshScriptDrift(repo);
  if (drift.state === "drifted") {
    alerts.push({ level: "warn", text: `Installed refresh script differs from main (${drift.reason}); reinstall with scripts/install-refresh-schedule.sh` });
  }

  return {
    lastRun: { date: newest.date, log: logPath, ageHours },
    overall: running ? "running" : newest.parsed.overall,
    summary: newest.parsed.summary,
    steps: newest.parsed.steps.map((step, index, all) => {
      const inProgress = running && index === all.length - 1 && step.reason === "the run stopped during this step";
      const status = inProgress ? "running" : step.status;
      return {
        name: step.name,
        status,
        reason: inProgress ? null : step.reason,
        notes: step.notes,
        consecutiveFailedDays: status === "failed" ? (streaks[step.name] ?? 1) : 0,
      };
    }),
    hiddenFailures: newest.parsed.hiddenFailures,
    history: runs.map((entry) => ({
      date: entry.date,
      overall: entry.parsed.overall,
      failedSteps: entry.parsed.failedSteps,
    })),
    reports: reports.data,
    installedScript: drift,
    alerts,
  };
}

function collectReports(logDate) {
  const alerts = [];
  const data = {};
  const jobsPath = join(LOG_DIR, "jobs-refresh-report.json");
  const eventsPath = join(LOG_DIR, "events-refresh-report.json");
  const changesPath = join(LOG_DIR, "data-changes.json");
  const triagePath = join(LOG_DIR, "data-triage.json");

  try {
    const jobs = readJson(jobsPath);
    const nonHealthy = (jobs.sourceRuns ?? []).filter((source) => source.status !== "healthy");
    data.jobs = {
      generatedAt: jobs.generatedAt,
      published: jobs.publishedPostingCount,
      previous: jobs.previousPostingCount,
      delta: jobs.publishedPostingCount - jobs.previousPostingCount,
      added: jobs.added,
      removed: jobs.removed,
      validationErrors: (jobs.validationErrors ?? []).length,
      sources: (jobs.sourceRuns ?? []).length,
      nonHealthySources: nonHealthy.map((source) => ({
        organization: source.organization,
        status: source.status,
        lastSuccessfulAt: source.lastSuccessfulAt,
        reason: source.reason,
      })),
    };
    if (data.jobs.validationErrors > 0) {
      alerts.push({ level: "red", text: `${data.jobs.validationErrors} jobs validation errors in the last refresh` });
    }
    if (jobs.generatedAt && !jobs.generatedAt.startsWith(logDate)) {
      alerts.push({ level: "warn", text: `jobs report is from ${jobs.generatedAt.slice(0, 10)}, not the last run (${logDate})` });
    }
  } catch (error) {
    data.jobs = { state: "unknown", reason: error.message };
  }

  try {
    const events = readJson(eventsPath);
    let delta = null;
    try {
      const changes = readJson(changesPath);
      delta = (changes.events?.added?.length ?? 0) - (changes.events?.removed?.length ?? 0);
    } catch {
      delta = null;
    }
    const nonHealthy = (events.feedRuns ?? []).filter((feed) => feed.status !== "healthy");
    data.events = {
      generatedAt: events.generatedAt,
      published: events.publishedRecordCount,
      delta,
      registry: events.registry?.status ?? null,
      feeds: (events.feedRuns ?? []).length,
      nonHealthyFeeds: nonHealthy.map((feed) => ({
        organization: feed.organization,
        status: feed.status,
        reason: feed.reason,
      })),
    };
  } catch (error) {
    data.events = { state: "unknown", reason: error.message };
  }

  const degraded = [
    ...(data.jobs?.nonHealthySources ?? []).map((source) => `${source.organization} (jobs, ${source.status})`),
    ...(data.events?.nonHealthyFeeds ?? []).map((feed) => `${feed.organization} (events, ${feed.status})`),
  ];
  if (degraded.length > 0) {
    alerts.push({ level: "warn", text: `Sources retained or degraded: ${degraded.join(", ")}` });
  }

  try {
    const triage = readJson(triagePath);
    data.triage = { attentionCount: triage.attentionCount, generatedAt: triage.generatedAt };
  } catch {
    data.triage = null;
  }
  return { data, alerts };
}

function refreshScriptDrift(repo) {
  if (!existsSync(INSTALLED_REFRESH)) return { state: "unknown", reason: "no installed copy" };
  const onMain = git(repo, ["show", "origin/main:scripts/refresh-data-local.sh"]);
  if (!onMain.ok) return { state: "unknown", reason: onMain.reason };
  const hash = (text) => createHash("sha256").update(text.trim()).digest("hex");
  const installed = readFileSync(INSTALLED_REFRESH, "utf8");
  if (hash(installed) === hash(onMain.stdout)) return { state: "current" };
  const missingSteps = [...onMain.stdout.matchAll(/step "([^"$]+)"/g)]
    .map((match) => match[1])
    .filter((name) => !installed.includes(`step "${name}"`));
  return {
    state: "drifted",
    reason: missingSteps.length > 0 ? `missing steps: ${missingSteps.join(", ")}` : "contents differ",
  };
}

// Production reads the Cloud Storage snapshot (SNAPSHOT_SOURCE=storage), so the
// live snapshot's age is the freshness signal; data no longer lands as commits.
async function collectFreshness(now) {
  const alerts = [];
  const result = {};

  try {
    const health = await fetchJson(`${SITE}/api/health?deep=1`);
    result.health = { httpStatus: health.status, ...health.json };
    if (!health.ok || health.json?.status !== "ok") {
      alerts.push({ level: "red", text: `${SITE}/api/health?deep=1 returned ${health.status} ${JSON.stringify(health.json ?? {})}` });
    }
  } catch (error) {
    result.health = { state: "unknown", reason: error.message };
    alerts.push({ level: "warn", text: `Health check unreachable: ${error.message}` });
  }

  try {
    const jobs = await fetchJson(`${SITE}/api/jobs?limit=1`);
    const servedAt = jobs.json?.coverage?.snapshotGeneratedAt ?? null;
    result.liveSnapshot = {
      generatedAt: servedAt,
      ageHours: servedAt ? hoursBetween(servedAt, now) : null,
      retainedSources: jobs.json?.coverage?.retainedSourceCount ?? null,
    };
    const alert = liveSnapshotAlert(result.liveSnapshot.ageHours, {
      warnAfterHours: LIVE_SNAPSHOT_WARN_AFTER_HOURS,
      staleAfterHours: STALE_AFTER_HOURS,
    });
    if (alert) alerts.push(alert);
  } catch (error) {
    result.liveSnapshot = { state: "unknown", reason: error.message };
    alerts.push({ level: "warn", text: `Live jobs snapshot unreadable: ${error.message}` });
  }

  return { ...result, alerts };
}

/** Cloud Scheduler's own record of each cron: failed, missed, paused or missing is red. */
async function collectCrons(now) {
  const jobs = await checkCrons({ now });
  return {
    jobs: jobs.map(({ name, level, lastAttemptAt, lastOk }) => ({ name, level, lastAttemptAt, lastOk })),
    alerts: jobs.filter((job) => job.level !== "ok").map((job) => ({ level: job.level, text: job.text })),
  };
}

async function collectProduction(repo) {
  const token = process.env["VERCEL_TOKEN"];
  if (!token) {
    return {
      state: "unknown",
      reason: "VERCEL_TOKEN is not set. Create a read-scoped token at https://vercel.com/account/tokens and export VERCEL_TOKEN before running pnpm status.",
    };
  }
  const link = [join(repo, ".vercel", "project.json"), join(repo, "apps", "web", ".vercel", "project.json")].find(existsSync);
  if (!link) return { state: "unknown", reason: "no .vercel/project.json (run vercel link)" };
  const { projectId, orgId } = readJson(link);
  const url = `https://api.vercel.com/v6/deployments?projectId=${projectId}&teamId=${orgId}&target=production&limit=5`;
  const response = await fetchJson(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) return { state: "unknown", reason: `Vercel API returned ${response.status}` };
  const deployments = response.json?.deployments ?? [];
  const latest = deployments.find((deployment) => deployment.meta?.githubCommitRef === "main") ?? deployments[0];
  if (!latest) return { state: "unknown", reason: "no production deployments returned" };

  const mainSha = git(repo, ["rev-parse", "origin/main"]);
  const state = latest.readyState ?? latest.state;
  const sha = latest.meta?.githubCommitSha ?? null;
  const alerts = [];
  if (state === "ERROR" || state === "CANCELED") {
    alerts.push({ level: "red", text: `Latest production deployment is ${state} (${sha?.slice(0, 9) ?? "unknown sha"})` });
  } else if (mainSha.ok && sha && sha !== mainSha.stdout && state === "READY") {
    alerts.push({ level: "warn", text: `Production runs ${sha.slice(0, 9)}; origin/main is ${mainSha.stdout.slice(0, 9)}` });
  }
  return {
    deployment: {
      state,
      url: latest.url ? `https://${latest.url}` : null,
      sha,
      createdAt: latest.created ? new Date(latest.created).toISOString() : null,
    },
    originMain: mainSha.ok ? mainSha.stdout : null,
    alerts,
  };
}

function collectWaiting(now, repo) {
  const result = { alerts: [] };

  const prs = run("gh", ["pr", "list", "--state", "open", "--limit", "50", "--json", "number,title,headRefName,createdAt,mergeable,reviewDecision,isDraft,url"], { cwd: repo, timeout: 30_000 });
  result.pullRequests = prs.ok
    ? JSON.parse(prs.stdout).map((pr) => ({
        number: pr.number,
        title: pr.title,
        branch: pr.headRefName,
        ageDays: Math.round((hoursBetween(pr.createdAt, now) / 24) * 10) / 10,
        mergeable: pr.mergeable,
        review: pr.reviewDecision || "none",
        draft: pr.isDraft,
        url: pr.url,
      }))
    : { state: "unknown", reason: prs.reason };

  const mergedPrs = run("gh", ["pr", "list", "--state", "merged", "--limit", "300", "--json", "headRefName"], { cwd: repo, timeout: 30_000 });
  const mergedHeads = new Set(mergedPrs.ok ? JSON.parse(mergedPrs.stdout).map((pr) => pr.headRefName) : []);
  const openHeads = new Set(Array.isArray(result.pullRequests) ? result.pullRequests.map((pr) => pr.branch) : []);

  const isMerged = (ref) => {
    const check = run("git", ["-C", repo, "merge-base", "--is-ancestor", ref, "origin/main"]);
    return check.ok;
  };

  const refs = git(repo, ["for-each-ref", "refs/heads", "--format=%(refname:short)%09%(objectname)%09%(committerdate:iso-strict)"]);
  if (refs.ok) {
    const branches = refs.stdout.split("\n").filter(Boolean).map((line) => {
      const [name, sha, date] = line.split("\t");
      return { name, sha, date };
    });
    const remote = new Set(
      git(repo, ["for-each-ref", "refs/remotes/origin", "--format=%(refname:short)"]).stdout.split("\n").map((ref) => ref.replace(/^origin\//, "")),
    );
    const merged = [];
    const unpushed = [];
    for (const branch of branches) {
      if (branch.name === "main") continue;
      const viaAncestry = isMerged(branch.sha);
      const viaPr = !viaAncestry && mergedHeads.has(branch.name) && !openHeads.has(branch.name);
      if (viaAncestry || viaPr) {
        merged.push({ name: branch.name, how: viaAncestry ? "ancestor of origin/main" : "PR merged" });
        continue;
      }
      const pushed = remote.has(branch.name) && run("git", ["-C", repo, "merge-base", "--is-ancestor", branch.sha, `origin/${branch.name}`]).ok;
      if (!pushed) {
        unpushed.push({
          name: branch.name,
          lastCommitDaysAgo: Math.round((hoursBetween(branch.date, now) / 24) * 10) / 10,
          onRemote: remote.has(branch.name),
        });
      }
    }
    result.branches = { total: branches.length, mergedNotDeleted: merged, unpushed };
  } else {
    result.branches = { state: "unknown", reason: refs.reason };
  }

  const list = git(repo, ["worktree", "list", "--porcelain"]);
  if (list.ok) {
    const worktrees = parseWorktreePorcelain(list.stdout).map((worktree, index) => {
      const exists = existsSync(worktree.path);
      let dirty = null;
      let untracked = null;
      if (exists && !worktree.prunable) {
        const status = run("git", ["--no-optional-locks", "-C", worktree.path, "status", "--porcelain"], { timeout: 30_000 });
        if (status.ok) ({ dirty, untracked } = countStatusPorcelain(status.stdout));
      }
      let activeHoursAgo = null;
      const gitDir = exists ? run("git", ["-C", worktree.path, "rev-parse", "--absolute-git-dir"]) : null;
      if (gitDir?.ok) {
        const marker = [join(gitDir.stdout, "logs", "HEAD"), join(gitDir.stdout, "HEAD")].find(existsSync);
        if (marker) activeHoursAgo = hoursBetween(statSync(marker).mtime.toISOString(), now);
      }
      const merged = worktree.head
        ? isMerged(worktree.head) || (worktree.branch != null && mergedHeads.has(worktree.branch) && !openHeads.has(worktree.branch))
        : null;
      const verdict = classifyWorktree({
        isMain: index === 0,
        exists,
        prunable: worktree.prunable,
        locked: worktree.locked,
        dirty,
        untracked,
        merged,
        detached: worktree.detached,
        branch: worktree.branch,
        activeHoursAgo,
      });
      return {
        path: worktree.path,
        branch: worktree.branch ?? "(detached)",
        dirty,
        untracked,
        merged,
        activeHoursAgo,
        ...verdict,
      };
    });
    result.worktrees = worktrees;
  } else {
    result.worktrees = { state: "unknown", reason: list.reason };
  }

  return result;
}

function collectSetup() {
  if (!existsSync(ENV_FILE)) {
    return { state: "red", alerts: [{ level: "red", text: `Refresh env file missing: ${ENV_FILE}` }] };
  }
  const present = envKeyNames(readFileSync(ENV_FILE, "utf8"));
  const alerts = [];
  const missingRequired = REQUIRED_ENV_KEYS.filter((key) => !present.has(key));
  for (const key of missingRequired) {
    alerts.push({ level: "red", text: `refresh.env is missing ${key}; the refresh cannot run` });
  }
  const owed = OWED_ENV_KEYS.map((group) => ({ ...group, missing: group.keys.filter((key) => !present.has(key)) })).filter(
    (group) => group.missing.length > 0,
  );
  return {
    envFile: ENV_FILE,
    required: REQUIRED_ENV_KEYS.map((key) => ({ key, set: present.has(key) })),
    owed: owed.map((group) => ({ missing: group.missing, effect: group.why })),
    alerts,
  };
}

function collectTrust(now, repo) {
  const dir = join(repo, "founder", "trust");
  if (!existsSync(dir)) return { state: "unknown", reason: `no audits at ${dir}` };
  const audits = readdirSync(dir)
    .map((name) => ({ name, date: auditDate(name) }))
    .filter((entry) => entry.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (audits.length === 0) return { state: "unknown", reason: "no audit-*.md files" };
  const newest = audits[0];
  const headline = parseAuditHeadline(readFileSync(join(dir, newest.name), "utf8"));
  const ageDays = Math.floor(hoursBetween(`${newest.date}T12:00:00`, now) / 24);
  const alerts = [];
  for (const [kind, entry] of Object.entries(headline)) {
    if (entry.errorRatePct == null) continue;
    if (entry.errorRatePct >= TRUST_RED_PCT) {
      alerts.push({ level: "red", text: `${kind} audit error rate ${entry.errorRatePct}% (${newest.date})` });
    } else if (entry.errorRatePct >= TRUST_WARN_PCT) {
      alerts.push({ level: "warn", text: `${kind} audit error rate ${entry.errorRatePct}% (${newest.date})` });
    }
  }
  if (ageDays > TRUST_STALE_DAYS) {
    alerts.push({ level: "warn", text: `Newest trust audit is ${ageDays} days old` });
  }
  if (Object.keys(headline).length === 0) {
    return { state: "unknown", reason: `no headline found in ${newest.name}`, file: join(dir, newest.name) };
  }
  return { file: join(dir, newest.name), date: newest.date, ageDays, ...headline, previous: audits.slice(1).map((entry) => entry.date), alerts };
}

const USAGE_PROVIDERS = [
  {
    name: "searchDemand",
    collect: () => {
      const path = join(LOG_DIR, "search-demand.json");
      if (!existsSync(path)) return { state: "unknown", reason: "no search-demand.json yet" };
      const demand = readJson(path);
      const intents = demand.intents ?? [];
      return {
        state: "ok",
        window: `${demand.since}..${demand.until}`,
        searches: demand.searches,
        shapes: demand.shapes,
        zeroResult: intents.reduce((sum, intent) => sum + (intent.zeroResult ?? 0), 0),
        gaps: (demand.gaps ?? []).map((gap) => gap.label),
        generatedAt: demand.generatedAt,
      };
    },
  },
  // Add GA4 (mcp google-analytics or the Data API) and Firestore counters here.
  { name: "ga4", collect: () => ({ state: "not wired" }) },
  { name: "firestore", collect: () => ({ state: "not wired" }) },
];

function collectUsage() {
  const result = {};
  for (const provider of USAGE_PROVIDERS) {
    try {
      result[provider.name] = provider.collect();
    } catch (error) {
      result[provider.name] = { state: "unknown", reason: error.message };
    }
  }
  return result;
}

export async function collectStatus({ now = new Date(), fetchRemote = true } = {}) {
  const repo = resolveRepoRoot();
  if (fetchRemote) {
    // Keeps merge checks honest. Fetch only adds refs; it never prunes.
    git(repo, ["fetch", "--quiet", "origin", "main"], 30_000);
  }
  // Network probes first and together; the git probes below block the event
  // loop, which would otherwise eat into the fetch timeouts.
  const [freshness, production, crons] = await Promise.all([
    section("freshness", () => collectFreshness(now)),
    section("production", () => collectProduction(repo)),
    section("crons", () => collectCrons(now)),
  ]);
  const refresh = await section("refresh", () => collectRefresh(now, repo));
  const waiting = await section("waiting", () => collectWaiting(now, repo));
  const setup = await section("setup", () => collectSetup());
  const trust = await section("trust", () => collectTrust(now, repo));
  const usage = await section("usage", () => collectUsage());
  const sections = { refresh, freshness, crons, production, waiting, setup, trust, usage };
  const alerts = Object.entries(sections).flatMap(([name, value]) =>
    (value.alerts ?? []).map((alert) => ({ section: name, ...alert })),
  );
  return {
    generatedAt: now.toISOString(),
    repo,
    red: alerts.filter((alert) => alert.level === "red"),
    warn: alerts.filter((alert) => alert.level === "warn"),
    unknown: Object.entries(sections)
      .filter(([, value]) => value.state === "unknown")
      .map(([name, value]) => ({ section: name, reason: value.reason })),
    sections,
  };
}
