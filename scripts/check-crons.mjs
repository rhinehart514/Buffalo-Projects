#!/usr/bin/env node
// Did every production cron run, and did it succeed? Reads Cloud Scheduler's
// own record of each job (state, last attempt, last status) for the jobs
// scripts/schedule-crons.sh defines, and exits 1 when one failed, missed its
// last scheduled run, is paused or is missing. Read-only.
//
//   node scripts/check-crons.mjs          one line per job, exit 1 on red
//   node scripts/check-crons.mjs --json   the judged jobs as JSON
//
// Auth: GCP_ACCESS_TOKEN (the cron alarm workflow) calls the Cloud Scheduler
// API directly; without it, the local gcloud login is used. It needs only
// cloudscheduler.jobs.list. `pnpm status` shows the same verdicts.
// See docs/operations.md#cron-alarm.

import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SCHEDULE_SCRIPT = join(HERE, "schedule-crons.sh");
const PROJECT = process.env["GCP_PROJECT"] ?? "buffalo-projects-4ca32";
const REGION = process.env["SCHEDULER_REGION"] ?? "us-central1";

/** A run is judged missed only once it is this late, so a check never races the scheduler. */
const MISSED_AFTER_MS = 10 * 60_000;
/** Cloud Scheduler stamps an attempt a little after the minute it was due. */
const EARLY_TOLERANCE_MS = 2 * 60_000;

// google.rpc.Code names, so a failure reads as more than a number.
const RPC_CODES = {
  1: "CANCELLED",
  2: "UNKNOWN",
  3: "INVALID_ARGUMENT",
  4: "DEADLINE_EXCEEDED",
  5: "NOT_FOUND",
  7: "PERMISSION_DENIED",
  8: "RESOURCE_EXHAUSTED",
  9: "FAILED_PRECONDITION",
  13: "INTERNAL",
  14: "UNAVAILABLE",
  16: "UNAUTHENTICATED",
};

/** The jobs scripts/schedule-crons.sh defines: its JOBS rows are the one list. */
export function readScheduledJobs(scriptText) {
  const block = scriptText.match(/^JOBS=\(\n([\s\S]*?)^\)/m);
  if (!block) throw new Error("schedule-crons.sh has no JOBS=( ... ) block");
  return [...block[1].matchAll(/^\s*"([^"]+)"/gm)].map((match) => {
    const [name, schedule, path, deadline] = match[1].split("|");
    return { name, schedule, path, deadline };
  });
}

function fieldMatches(spec, value, min) {
  return spec.split(",").some((part) => {
    const [range, stepText] = part.split("/");
    const step = stepText ? Number(stepText) : 1;
    let from;
    let to;
    if (range === "*") {
      from = min;
      to = Number.POSITIVE_INFINITY;
    } else if (range.includes("-")) {
      [from, to] = range.split("-").map(Number);
    } else {
      from = Number(range);
      to = stepText ? Number.POSITIVE_INFINITY : from;
    }
    return value >= from && value <= to && (value - from) % step === 0;
  });
}

/**
 * The most recent minute at or before `now` that a five-field UTC cron
 * expression fires on, or null when none falls in the last eight days.
 */
export function previousRun(schedule, now) {
  const fields = schedule.trim().split(/\s+/);
  if (fields.length !== 5) return null;
  const [minute, hour, day, month, weekday] = fields;
  const at = new Date(now);
  at.setUTCSeconds(0, 0);
  for (let step = 0; step < 8 * 24 * 60; step += 1) {
    const dow = at.getUTCDay();
    if (
      fieldMatches(minute, at.getUTCMinutes(), 0) &&
      fieldMatches(hour, at.getUTCHours(), 0) &&
      fieldMatches(day, at.getUTCDate(), 1) &&
      fieldMatches(month, at.getUTCMonth() + 1, 1) &&
      (fieldMatches(weekday, dow, 0) || (dow === 0 && fieldMatches(weekday, 7, 0)))
    ) {
      return at;
    }
    at.setTime(at.getTime() - 60_000);
  }
  return null;
}

const ago = (from, now) => {
  const minutes = Math.round((now.getTime() - from.getTime()) / 60_000);
  return minutes < 120 ? `${minutes}m ago` : `${Math.round(minutes / 60)}h ago`;
};

/**
 * Judges each expected job against Cloud Scheduler's record of it. Every job
 * gets { name, level: "ok" | "red" | "warn", text, lastAttemptAt, lastOk }.
 */
export function judgeCrons({ expected, actual, now }) {
  const byName = new Map(actual.map((job) => [String(job.name).split("/").at(-1), job]));
  const judged = expected.map(({ name, schedule }) => {
    const job = byName.get(name);
    if (!job) {
      return { name, level: "red", text: `${name} is not in Cloud Scheduler; run scripts/schedule-crons.sh` };
    }
    const lastAttemptAt = job.lastAttemptTime ? new Date(job.lastAttemptTime) : null;
    const code = job.status?.code ?? 0;
    const base = { name, lastAttemptAt: lastAttemptAt?.toISOString() ?? null, lastOk: code === 0 && lastAttemptAt != null };
    if (job.state && job.state !== "ENABLED") {
      return { ...base, level: "red", text: `${name} is ${job.state.toLowerCase()} in Cloud Scheduler, so it never runs` };
    }
    if (job.schedule && job.schedule !== schedule) {
      return { ...base, level: "red", text: `${name} runs on "${job.schedule}" but schedule-crons.sh says "${schedule}"; rerun the script` };
    }
    const due = previousRun(schedule, now);
    const late = due != null && now.getTime() - due.getTime() >= MISSED_AFTER_MS;
    if (late && (!lastAttemptAt || lastAttemptAt.getTime() < due.getTime() - EARLY_TOLERANCE_MS)) {
      const last = lastAttemptAt ? `last attempt ${ago(lastAttemptAt, now)}` : "never attempted";
      return { ...base, level: "red", text: `${name} missed its ${due.toISOString().slice(0, 16)}Z run (${last})` };
    }
    if (code !== 0) {
      const label = RPC_CODES[code] ?? `code ${code}`;
      const when = lastAttemptAt ? ` ${ago(lastAttemptAt, now)}` : "";
      const message = job.status?.message ? `: ${job.status.message}` : "";
      return { ...base, level: "red", text: `${name} last attempt failed${when} (${label}${message})` };
    }
    if (!lastAttemptAt) {
      return { ...base, level: "warn", text: `${name} has not run yet` };
    }
    return { ...base, level: "ok", text: `${name} ok ${ago(lastAttemptAt, now)}` };
  });
  const known = new Set(expected.map((job) => job.name));
  for (const [name] of byName) {
    if (!known.has(name)) {
      judged.push({ name, level: "warn", text: `${name} is in Cloud Scheduler but not in schedule-crons.sh` });
    }
  }
  return judged;
}

/** Cloud Scheduler's jobs, through the API with a token or the local gcloud login. */
export async function listSchedulerJobs({ token = process.env["GCP_ACCESS_TOKEN"], fetcher = fetch } = {}) {
  if (token) {
    const url = `https://cloudscheduler.googleapis.com/v1/projects/${PROJECT}/locations/${REGION}/jobs?pageSize=500`;
    const response = await fetcher(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) {
      throw new Error(`Cloud Scheduler API returned ${response.status}${response.status === 403 ? " (the caller needs cloudscheduler.jobs.list)" : ""}`);
    }
    return (await response.json()).jobs ?? [];
  }
  const result = spawnSync(
    "gcloud",
    ["scheduler", "jobs", "list", `--project=${PROJECT}`, `--location=${REGION}`, "--format=json(name,schedule,state,status,lastAttemptTime,scheduleTime)"],
    { encoding: "utf8", timeout: 30_000 },
  );
  if (result.status !== 0 || result.error) {
    throw new Error(`gcloud scheduler jobs list failed: ${(result.error?.message ?? result.stderr ?? "").trim().split("\n")[0]}`);
  }
  return JSON.parse(result.stdout);
}

export async function checkCrons({ now = new Date(), list = listSchedulerJobs } = {}) {
  const expected = readScheduledJobs(readFileSync(SCHEDULE_SCRIPT, "utf8"));
  return judgeCrons({ expected, actual: await list(), now });
}

async function main() {
  const judged = await checkCrons();
  const red = judged.filter((job) => job.level === "red");
  if (process.argv.includes("--json")) {
    process.stdout.write(`${JSON.stringify(judged, null, 2)}\n`);
  } else {
    for (const job of judged) process.stdout.write(`${job.level.toUpperCase().padEnd(4)} ${job.text}\n`);
  }
  const summary = process.env["GITHUB_STEP_SUMMARY"];
  if (summary) {
    appendFileSync(summary, `## Crons\n\n${judged.map((job) => `- ${job.level === "ok" ? "ok" : job.level.toUpperCase()}: ${job.text}`).join("\n")}\n`);
  }
  if (red.length > 0) {
    process.stderr.write(`\n${red.length} cron job${red.length === 1 ? "" : "s"} need attention. Rerun one with: gcloud scheduler jobs run <name> --location=${REGION} --project=${PROJECT}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    process.stderr.write(`check-crons: ${error?.message ?? error}\n`);
    process.exitCode = 2;
  });
}
